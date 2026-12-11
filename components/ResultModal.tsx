"use client";
import { ArrowRight, List, RotateCcw, Trophy } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button, Card, StatusPill } from "@/components/ui/primitives";
import { GameStars } from "@/components/ui/GameStars";
type ResultModalProps = { isOpen: boolean; level: number; score: number; stars: 0 | 1 | 2 | 3; bestScore: number; hasNextLevel: boolean; isNextUnlocked: boolean; onReplay: () => void; onNextLevel: () => void; onBackToLevels: () => void };
export default function ResultModal({ isOpen, level, score, stars, bestScore, hasNextLevel, isNextUnlocked, onReplay, onNextLevel, onBackToLevels }: ResultModalProps) {
  if (!isOpen) return null;
  const scorePercentage = Math.round(score * 100);
  const bestPercentage = Math.round(bestScore * 100);
  const isNewBest = score >= bestScore && score > 0;
  return <Modal title={`Level ${level} complete`} onClose={onBackToLevels}>
    <div className="elxie-result-summary"><Trophy size={36} aria-hidden="true" /><GameStars stars={stars} large /><p>Nice effort!</p></div>
    <Card tone="teal" className="elxie-stack"><div className="elxie-result-summary"><strong className="elxie-title">{scorePercentage}%</strong><span>Score</span></div><div className="elxie-modal-heading"><span>Best result</span><strong>{bestPercentage}%</strong></div>{isNewBest && <StatusPill tone="success">Best score matched or improved</StatusPill>}</Card>
    {hasNextLevel && isNextUnlocked && <Button fullWidth icon={<ArrowRight />} onClick={onNextLevel}>Next level</Button>}
    <Button fullWidth variant="outline" icon={<RotateCcw />} onClick={onReplay}>Replay level</Button>
    <Button fullWidth variant="ghost" icon={<List />} onClick={onBackToLevels}>Back to levels</Button>
  </Modal>;
}
