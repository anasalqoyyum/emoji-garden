import { useEffect, useRef, useState, useCallback } from "react";

const CANVAS_SIZE = 1000; // 1000x1000 grid
const COOLDOWN_SECONDS = 300;
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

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

		// Clear canvas with white background
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, canvas.width, canvas.height);

		// Draw subtle grid lines every 100 cells
		ctx.strokeStyle = "#e0e0e0";
		ctx.lineWidth = 1;
		for (let i = 0; i <= CANVAS_SIZE; i += 100) {
			ctx.beginPath();
			ctx.moveTo(i, 0);
			ctx.lineTo(i, canvas.height);
			ctx.stroke();

			ctx.beginPath();
			ctx.moveTo(0, i);
			ctx.lineTo(canvas.width, i);
			ctx.stroke();
		}
	}, []);

	// Draw pixels (emojis)
	const drawPixels = useCallback(() => {
		drawBackground();

		const canvas = canvasRef.current;
		if (!canvas) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		// Draw emojis - each emoji occupies 1 cell (1px)
		// We'll scale the font to be visible
		ctx.font = "10px Arial";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";

		for (const [key, emoji] of pixelsRef.current.entries()) {
			const [x, y] = key.split(":").map(Number);
			// Draw emoji at the exact pixel position
			ctx.fillText(emoji, x + 0.5, y + 0.5);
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
			// Connect to backend on port 3001
			const wsUrl = `${protocol}//localhost:3001/ws?userId=${encodeURIComponent(uid)}`;

			console.log("Connecting to WebSocket:", wsUrl);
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
						console.log("Received emoji placement:", x, y, emoji);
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
			if (!userId) {
				console.error("No user ID");
				return;
			}

			console.log("Placing emoji at:", x, y, selectedEmoji);

			try {
				const response = await fetch(`${API_URL}/api/trpc/canvas.placeEmoji`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						x,
						y,
						emoji: selectedEmoji,
						userId,
					}),
				});

				if (!response.ok) {
					throw new Error(`HTTP error! status: ${response.status}`);
				}

				const result = (await response.json()) as PlaceEmojiResponse;
				console.log("Place emoji response:", result);

				if (result.success && result.pixel) {
					pixelsRef.current.set(
						`${result.pixel.x}:${result.pixel.y}`,
						result.pixel.emoji,
					);
					drawPixels();

					// Set cooldown
					setCooldownTime(COOLDOWN_SECONDS);
					startCooldownTimer();
					setError("");
				} else if (result.error) {
					setError(result.error);
					console.error("Placement error:", result.error);
				}
			} catch (err) {
				const errorMsg = (err as Error).message;
				setError(errorMsg);
				console.error("Failed to place emoji:", err);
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
				console.log("Generating user ID...");
				const response = await fetch(
					`${API_URL}/api/trpc/canvas.generateUserId`,
					{
						method: "GET",
					},
				);

				if (!response.ok) {
					throw new Error(`HTTP error! status: ${response.status}`);
				}

				const result = (await response.json()) as { userId: string };
				console.log("User ID response:", result);

				if (result?.userId) {
					setUserId(result.userId);
					setupWebSocket(result.userId);
				}
			} catch (err) {
				console.error("Failed to generate user ID:", err);
				setError("Failed to connect to backend");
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
				console.log("Loading canvas state...");
				const response = await fetch(`${API_URL}/api/trpc/canvas.getState`, {
					method: "GET",
				});

				if (!response.ok) {
					throw new Error(`HTTP error! status: ${response.status}`);
				}

				const canvasData = (await response.json()) as CanvasState;
				console.log("Canvas state loaded:", canvasData);

				if (canvasData?.pixels) {
					pixelsRef.current = new Map(Object.entries(canvasData.pixels));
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
			if (!canvasRef.current || !userId) {
				console.log("Cannot place: no canvas or user ID");
				return;
			}

			if (cooldownTime > 0) {
				setError(
					`Cooldown active. Wait ${Math.floor(cooldownTime / 60)}:${(cooldownTime % 60).toString().padStart(2, "0")}`,
				);
				return;
			}

			const rect = canvasRef.current.getBoundingClientRect();
			// Calculate exact pixel position in the 1000x1000 grid
			const x = Math.floor(
				((e.clientX - rect.left) / rect.width) * CANVAS_SIZE,
			);
			const y = Math.floor(
				((e.clientY - rect.top) / rect.height) * CANVAS_SIZE,
			);

			console.log("Canvas clicked at:", x, y);

			if (x < 0 || x >= CANVAS_SIZE || y < 0 || y >= CANVAS_SIZE) {
				console.log("Click out of bounds");
				return;
			}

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
			<div className="w-full h-screen flex items-center justify-center bg-[#f0e68c]">
				<div className="text-xl text-gray-800">Loading...</div>
			</div>
		);
	}

	return (
		<div className="w-full h-screen flex flex-col bg-[#f0e68c]">
			{/* Simple Header */}
			<div className="bg-[#daa520] shadow-md p-6 border-b-4 border-[#b8860b]">
				<div className="max-w-7xl mx-auto">
					<h1 className="text-4xl font-bold text-gray-900 mb-4 text-center">
						Emoji Garden
					</h1>

					{/* Status */}
					<div className="flex items-center justify-center gap-4 mb-4 flex-wrap">
						<div
							className={`px-4 py-2 rounded-full text-sm font-medium ${
								wsConnected
									? "bg-green-500 text-white"
									: "bg-red-500 text-white"
							}`}
						>
							{wsConnected ? "● Connected" : "● Disconnected"}
						</div>
						<div className="text-sm text-gray-800 bg-white px-3 py-2 rounded">
							User ID: {userId.slice(0, 8)}...
						</div>
					</div>

					{error && (
						<div className="text-center text-red-700 bg-red-100 px-4 py-2 rounded mb-4">
							{error}
						</div>
					)}

					{/* Emoji Picker */}
					<div className="flex items-center justify-center gap-4 flex-wrap">
						<span className="text-gray-900 font-semibold">Select Emoji:</span>
						<div className="flex gap-2 flex-wrap justify-center">
							{emojis.map((emoji) => (
								<button
									key={emoji}
									type="button"
									onClick={() => setSelectedEmoji(emoji)}
									className={`text-3xl px-4 py-3 rounded-lg transition-all ${
										selectedEmoji === emoji
											? "bg-blue-500 scale-110 shadow-lg"
											: "bg-white hover:bg-gray-100 hover:scale-105"
									}`}
								>
									{emoji}
								</button>
							))}
						</div>

						{/* Cooldown Display */}
						{cooldownTime > 0 && (
							<div className="w-full text-center mt-2">
								<div className="inline-block bg-red-500 text-white font-bold px-6 py-3 rounded-lg text-lg">
									Cooldown: {Math.floor(cooldownTime / 60)}:
									{(cooldownTime % 60).toString().padStart(2, "0")}
								</div>
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Canvas */}
			<div className="flex-1 overflow-auto flex items-center justify-center p-8">
				<div className="bg-white rounded-lg shadow-2xl p-2">
					<canvas
						ref={canvasRef}
						width={CANVAS_SIZE}
						height={CANVAS_SIZE}
						onClick={handleCanvasClick}
						className="border-4 border-gray-800 cursor-crosshair rounded"
						style={{
							width: "800px",
							height: "800px",
							imageRendering: "pixelated",
						}}
					/>
				</div>
			</div>

			{/* Footer */}
			<div className="bg-[#daa520] border-t-4 border-[#b8860b] p-4 text-center">
				<p className="text-gray-900 font-medium">
					Click on the canvas to place an emoji • 5-minute cooldown between
					placements
				</p>
				<p className="text-gray-800 text-sm mt-1">
					Canvas: 1000x1000 grid (each cell is 1 pixel)
				</p>
			</div>
		</div>
	);
}
