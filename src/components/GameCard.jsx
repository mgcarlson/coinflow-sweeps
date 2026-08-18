import { Cherry, Sparkles, Gem, Spade, CircleDot, Dice5 } from "lucide-react";

const ICONS = { Cherry, Sparkles, Gem, Spade, CircleDot, Dice5 };

export default function GameCard({ game, onPlay }) {
  const Icon = ICONS[game.icon] || Sparkles;
  return (
    <button type="button" className={"game-card " + game.gradient} onClick={() => onPlay(game)}>
      <span className="gc-shine" />
      <span className="gc-icon"><Icon size={20} /></span>
      <div>
        <div className="gc-title">{game.title}</div>
        <div className="gc-tag">{game.tag}</div>
      </div>
    </button>
  );
}
