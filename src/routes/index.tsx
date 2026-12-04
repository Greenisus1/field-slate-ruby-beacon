import { createFileRoute } from "@tanstack/react-router";
import { BlinkDrive } from "@/game/BlinkDrive";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <BlinkDrive />;
}
