import { Cherry, Sparkles, Gem, Spade, CircleDot, Dice5 } from "lucide-react";

const ICONS = { Cherry, Sparkles, Gem, Spade, CircleDot, Dice5 };

export default function GameCard({ game, onPlay }) {
  const Icon = ICONS[game.icon] || Sparkles;
  return (
    <div className={"game-card " + game.gradient} onClick={() => onPlay(game)}>
      <span className="gc-icon"><Icon size={18} /></span>
      <div>
        <div className="gc-title">{game.title}</div>
        <div className="gc-tag">{game.playable ? "Play · " + game.tag : game.tag}</div>
      </div>
    </div>
  );
}
