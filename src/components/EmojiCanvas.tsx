import { useEffect, useRef, useState, useCallback } from "react";

const PIXEL_SIZE = 20;
const CANVAS_SIZE = 1000;
const COOLDOWN_SECONDS = 300;

interface CanvasState {
	canvasSize: number;
	pixels: Record<string, string>;
}

interface PlaceEmojiResponse {
	success: boolean;
	error?: string;
	pixel?: {
		x: number;
		y: number;
		emoji: string;
		timestamp: number;
	};
}

export function EmojiCanvas() {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [userId, setUserId] = useState<string>("");
	const [selectedEmoji, setSelectedEmoji] = useState<string>("😀");
	const [cooldownTime, setCooldownTime] = useState<number>(0);
	const [wsConnected, setWsConnected] = useState<boolean>(false);
	const [error, setError] = useState<string>("");
	const [isLoading, setIsLoading] = useState<boolean>(true);
	const wsRef = useRef<WebSocket | null>(null);
	const pixelsRef = useRef<Map<string, string>>(new Map());
	const cooldownIntervalRef = useRef<NodeJS.Timeout | null>(null);
	const setupRef = useRef<boolean>(false);

	// Draw canvas background and grid
	const drawBackground = useCallback(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		// Clear canvas
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		// Draw grid
		ctx.strokeStyle = "#e0e0e0";
		ctx.lineWidth = 1;
		for (let i = 0; i <= CANVAS_SIZE; i += 100) {
			const pos = (i / CANVAS_SIZE) * canvas.width;
			ctx.beginPath();
			ctx.moveTo(pos, 0);
			ctx.lineTo(pos, canvas.height);
			ctx.stroke();

			ctx.beginPath();
			ctx.moveTo(0, pos);
			ctx.lineTo(canvas.width, pos);
			ctx.stroke();
		}
	}, []);

	// Draw pixels
	const drawPixels = useCallback(() => {
		drawBackground();

		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		ctx.font = `${Math.floor((canvas.width / CANVAS_SIZE) * 16)}px Arial`;
		for (const [key, emoji] of pixelsRef.current.entries()) {
			const [x, y] = key.split(":").map(Number);
			const canvasX = (x / CANVAS_SIZE) * canvas.width;
			const canvasY = (y / CANVAS_SIZE) * canvas.height;
			const size = (canvas.width / CANVAS_SIZE) * PIXEL_SIZE;

			ctx.fillText(emoji, canvasX + size / 4, canvasY + size / 1.5);
		}
	}, [drawBackground]);

	// Start cooldown timer
	const startCooldownTimer = useCallback(() => {
		if (cooldownIntervalRef.current) {
			clearInterval(cooldownIntervalRef.current);
		}

		cooldownIntervalRef.current = setInterval(() => {
			setCooldownTime((prev) => {
				if (prev <= 1) {
					if (cooldownIntervalRef.current) {
						clearInterval(cooldownIntervalRef.current);
					}
					return 0;
				}
				return prev - 1;
			});
		}, 1000);
	}, []);

	// Setup WebSocket connection
	const setupWebSocket = useCallback(
		(uid: string) => {
			const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
			const wsUrl = `${protocol}//${window.location.host}/ws?userId=${encodeURIComponent(uid)}`;

			const ws = new WebSocket(wsUrl);

			ws.onopen = () => {
				console.log("WebSocket connected");
				setWsConnected(true);
				setError("");
			};

			ws.onmessage = (event) => {
				try {
					const message = JSON.parse(event.data);
					if (message.type === "emoji-placed") {
						const { x, y, emoji } = message.data as {
							x: number;
							y: number;
							emoji: string;
						};
						pixelsRef.current.set(`${x}:${y}`, emoji);
						drawPixels();
					}
				} catch (err) {
					console.error("Failed to parse WebSocket message:", err);
				}
			};

			ws.onclose = () => {
				console.log("WebSocket disconnected");
				setWsConnected(false);
			};

			ws.onerror = (err) => {
				console.error("WebSocket error:", err);
				setError("WebSocket connection error");
			};

			wsRef.current = ws;
		},
		[drawPixels],
	);

	// Place emoji async function
	const placeEmojiAsync = useCallback(
		async (x: number, y: number) => {
			if (!userId) return;

			try {
				const response = await fetch("/api/trpc/canvas.placeEmoji", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						0: {
							x,
							y,
							emoji: selectedEmoji,
							userId,
						},
					}),
				});
				const result = await response.json();

				// tRPC wraps responses in an array
				const typedResult = (result as unknown[])[0] as PlaceEmojiResponse;
				if (typedResult.success && typedResult.pixel) {
					pixelsRef.current.set(
						`${typedResult.pixel.x}:${typedResult.pixel.y}`,
						typedResult.pixel.emoji,
					);
					drawPixels();

					// Set cooldown
					setCooldownTime(COOLDOWN_SECONDS);
					startCooldownTimer();

					// Broadcast to other clients
					if (wsRef.current?.readyState === WebSocket.OPEN) {
						wsRef.current.send(
							JSON.stringify({
								type: "emoji-placed",
								data: typedResult.pixel,
							}),
						);
					}
					setError("");
				} else if (typedResult.error) {
					setError(typedResult.error);
				}
			} catch (err) {
				setError((err as Error).message);
			}
		},
		[userId, selectedEmoji, drawPixels, startCooldownTimer],
	);

	// Generate user ID and initialize
	useEffect(() => {
		const initUser = async () => {
			if (setupRef.current) return;
			setupRef.current = true;

			try {
				const response = await fetch("/api/trpc/canvas.generateUserId", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({}),
				});
				const result = await response.json();

				// tRPC wraps responses in an array
				const data = (result as unknown[])[0] as { userId: string };
				if (data?.userId) {
					setUserId(data.userId);
					setupWebSocket(data.userId);
				}
			} catch (err) {
				console.error("Failed to generate user ID:", err);
				setError("Failed to connect");
			} finally {
				setIsLoading(false);
			}
		};

		initUser();
	}, [setupWebSocket]);

	// Load initial canvas state
	useEffect(() => {
		const loadCanvas = async () => {
			if (isLoading) return;

			try {
				const response = await fetch("/api/trpc/canvas.getState", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({}),
				});
				const result = await response.json();

				// tRPC wraps responses in an array
				const canvasData = (result as unknown[])[0] as CanvasState;
				if (canvasData?.pixels) {
					pixelsRef.current = new Map(
						Object.entries(canvasData.pixels).map(([key, emoji]) => [
							key,
							emoji,
						]),
					);
					drawPixels();
				}
			} catch (err) {
				console.error("Failed to load canvas:", err);
				setError("Failed to load canvas");
			}
		};

		loadCanvas();
	}, [isLoading, drawPixels]);

	// Initial background draw
	useEffect(() => {
		drawBackground();
	}, [drawBackground]);

	// Handle canvas click
	const handleCanvasClick = useCallback(
		(e: React.MouseEvent<HTMLCanvasElement>) => {
			if (!canvasRef.current || !userId || cooldownTime > 0) return;

			const rect = canvasRef.current.getBoundingClientRect();
			const x = Math.floor(
				((e.clientX - rect.left) / rect.width) * CANVAS_SIZE,
			);
			const y = Math.floor(
				((e.clientY - rect.top) / rect.height) * CANVAS_SIZE,
			);

			if (x < 0 || x >= CANVAS_SIZE || y < 0 || y >= CANVAS_SIZE) return;

			placeEmojiAsync(x, y);
		},
		[userId, cooldownTime, placeEmojiAsync],
	);

	// Cleanup
	useEffect(() => {
		return () => {
			if (cooldownIntervalRef.current) {
				clearInterval(cooldownIntervalRef.current);
			}
			if (wsRef.current) {
				wsRef.current.close();
			}
		};
	}, []);

	const emojis = [
		"😀",
		"😂",
		"❤️",
		"👍",
		"🎉",
		"🔥",
		"✨",
		"🚀",
		"🌟",
		"💯",
		"🎨",
		"🌈",
	];

	if (isLoading) {
		return (
			<div className="w-full h-screen flex items-center justify-center bg-gray-50">
				<div className="text-xl text-gray-600">Loading...</div>
			</div>
		);
	}

	return (
		<div className="w-full h-screen flex flex-col bg-gray-50">
			{/* Header */}
			<div className="bg-white shadow p-4 border-b">
				<div className="max-w-7xl mx-auto">
					<h1 className="text-3xl font-bold text-gray-800 mb-4">
						🎨 Emoji Garden
					</h1>

					{/* Status */}
					<div className="flex items-center gap-4 mb-4">
						<div
							className={`px-3 py-1 rounded-full text-sm font-medium ${
								wsConnected
									? "bg-green-100 text-green-800"
									: "bg-red-100 text-red-800"
							}`}
						>
							{wsConnected ? "● Connected" : "● Disconnected"}
						</div>
						<div className="text-sm text-gray-600">
							User ID: {userId.slice(0, 8)}...
						</div>
						{error && <div className="text-sm text-red-600">{error}</div>}
					</div>

					{/* Emoji Picker */}
					<div className="flex items-center gap-4 flex-wrap">
						<span className="text-gray-700 font-medium">Select Emoji:</span>
						<div className="flex gap-2">
							{emojis.map((emoji) => (
								<button
									key={emoji}
									type="button"
									onClick={() => setSelectedEmoji(emoji)}
									className={`text-2xl px-3 py-2 rounded transition-all ${
										selectedEmoji === emoji
											? "bg-blue-500 scale-110"
											: "bg-gray-200 hover:bg-gray-300"
									}`}
								>
									{emoji}
								</button>
							))}
						</div>

						{/* Cooldown Display */}
						{cooldownTime > 0 && (
							<div className="ml-auto text-red-600 font-bold">
								Cooldown: {Math.floor(cooldownTime / 60)}:
								{(cooldownTime % 60).toString().padStart(2, "0")}
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Canvas */}
			<div className="flex-1 overflow-auto flex items-center justify-center p-4">
				<div className="bg-white rounded-lg shadow-lg">
					<canvas
						ref={canvasRef}
						width={600}
						height={600}
						onClick={handleCanvasClick}
						className="border-2 border-gray-300 cursor-crosshair rounded"
					/>
				</div>
			</div>

			{/* Footer */}
			<div className="bg-white border-t p-4 text-center text-sm text-gray-600">
				Click on the canvas to place emoji. 5-minute cooldown between
				placements.
			</div>
		</div>
	);
}
