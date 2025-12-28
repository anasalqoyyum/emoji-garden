import { createFileRoute } from "@tanstack/react-router";
import { EmojiCanvas } from "@/components/EmojiCanvas";

export const Route = createFileRoute("/")({ component: App });

function App() {
	return <EmojiCanvas />;
}
