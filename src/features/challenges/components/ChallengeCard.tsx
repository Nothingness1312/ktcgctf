// React Imports
import React, { memo } from "react";
import { Flame, Sparkles, AlertTriangle, Flag, CheckCircle2 } from 'lucide-react';

// Shared Imports
import APP from '@/config';
import { ChallengeWithSolve } from '@/shared/types'
import { getCategoryDetails, getCategoryIcon, getDifficultyStyle, getChallengeFeatureType } from '../lib'

interface ChallengeCardProps {
  challenge: ChallengeWithSolve & {
    has_first_blood?: boolean;
    is_new?: boolean;
    has_questions?: boolean;
    is_team_solved?: boolean;
    is_maintenance?: boolean;
  };
  highlightTeamSolves?: boolean;
  onOpenChallenge: (challenge: ChallengeWithSolve) => void;
}

const ChallengeCard: React.FC<ChallengeCardProps> = ({ challenge, highlightTeamSolves = true, onOpenChallenge }) => {
  const isRecentlyCreated = challenge.is_new;
  const noFirstBlood = !challenge.has_first_blood;
  const isMaintenance = !!challenge.is_maintenance;
  const isTeamSolved = !!challenge.is_team_solved && highlightTeamSolves;

  const featureType = getChallengeFeatureType(challenge);
  const featureBadge = featureType === 'N' ? null : featureType;

  const isSolved = challenge.is_solved;
  const isAnySolved = isSolved || isTeamSolved;

  // Difficulty color mapping
  const rawDiff = (challenge.difficulty || '').toString().trim();
  const normalizedDiff = rawDiff === 'imposible' ? 'Impossible' : rawDiff.charAt(0).toUpperCase() + rawDiff.slice(1).toLowerCase();
  const colorName = (APP as any).difficultyStyles?.[normalizedDiff];
  const { textClass: diffTextColor } = getDifficultyStyle(colorName);

  // Icon lookup for background decoration (UI-layer only)
  const { color: categoryIconColor, borderColor: categoryBorderColor, badgeColor: categoryBadgeColor } = getCategoryDetails(challenge.category);
  const CategoryIcon = getCategoryIcon(challenge.category);

  const handleOpen = () => {
    if (!isMaintenance) onOpenChallenge(challenge);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isMaintenance || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    onOpenChallenge(challenge);
  };

  return (
    <div
      data-tour="challenge-card"
      key={challenge.id}
      role={isMaintenance ? undefined : 'button'}
      tabIndex={isMaintenance ? undefined : 0}
      className={`relative w-full h-full group ${isMaintenance ? 'cursor-not-allowed' : 'cursor-pointer hover:-translate-y-1 hover:z-50'} transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C98A2C]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950
        ${isAnySolved ? 'opacity-70 hover:opacity-100' : 'opacity-100'}`}
      style={{ transformOrigin: 'center' }}
      onClick={isMaintenance ? undefined : handleOpen}
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
    >
      {/* Hover Glow Overlay */}
      <div className={`absolute inset-0 rounded-[24px] transition-all duration-500 pointer-events-none
        ${isSolved ? 'group-hover:bg-emerald-500/[0.08]' :
          isTeamSolved ? 'group-hover:bg-violet-500/[0.08]' :
            'group-hover:bg-[#C98A2C]/[0.08]'}`} />

      {/* Top Accent Line — only for unsolved */}
      {!isAnySolved && !isMaintenance && (
        <div className="absolute top-0 left-4 right-4 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#C98A2C]/80 to-transparent z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      )}

      <div className={`relative h-full flex flex-col overflow-hidden rounded-[24px] border p-4 md:p-5 backdrop-blur-xl transition-all duration-400 z-0
        ${isMaintenance
          ? 'border-amber-500/20 bg-amber-500/[0.04] shadow-none'
          : isSolved
            ? 'border-emerald-500/25 bg-slate-900/75 shadow-[0_10px_35px_rgba(16,185,129,0.08)]'
            : isTeamSolved
              ? 'border-violet-500/25 bg-slate-900/75 shadow-[0_10px_35px_rgba(139,92,246,0.08)]'
              : 'border-slate-800/80 bg-[linear-gradient(145deg,rgba(15,23,42,0.96),rgba(10,16,24,0.92))] shadow-[0_10px_35px_rgba(2,6,23,0.28)] group-hover:shadow-[0_16px_45px_rgba(2,6,23,0.35)]'}`}
      >

        {/* Subtle Background Category Icon */}
        <div className={`absolute right-0 bottom-0 pointer-events-none z-0 overflow-hidden rounded-br-[24px] transition-transform duration-500 ${categoryIconColor}
          ${isAnySolved ? 'opacity-[0.04]' : 'opacity-[0.10] group-hover:opacity-[0.16] group-hover:scale-105 transition-all'}`}>
          <CategoryIcon size={110} strokeWidth={1.2} />
        </div>

        {/* Solved Flag Badge — flush top-right corner, only user-solved */}
        {isSolved && (
          <div className="absolute top-0 right-0 z-20 flex items-center justify-center w-9 h-9 rounded-tr-2xl rounded-bl-2xl bg-green-500/15 border-b border-l border-green-500/40">
            <Flag size={13} className="text-green-400 fill-green-400" strokeWidth={2} />
          </div>
        )}

        {/* Team Solved Badge — top-right, only team solved (not personally) */}
        {isTeamSolved && !isSolved && (
          <div className="absolute top-0 right-0 z-20 flex items-center justify-center w-9 h-9 rounded-tr-2xl rounded-bl-2xl bg-purple-500/15 border-b border-l border-purple-500/40">
            <CheckCircle2 size={13} className="text-purple-400" strokeWidth={2} />
          </div>
        )}

        <div className="relative flex-1 flex flex-col z-10">
          {/* Maintenance Overlay Info */}
          {isMaintenance && (
            <div className="absolute inset-0 z-10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500 bg-white/70 dark:bg-gray-950 backdrop-blur-[4px] rounded-xl pointer-events-none">
              <p className="text-[10px] font-black text-center px-4 text-amber-600 dark:text-amber-500 leading-relaxed uppercase tracking-wider">
                This service is currently unavailable. Points remain awarded to those who solved it.
              </p>
            </div>
          )}

          {/* Header Area */}
          <div className="mb-3 flex items-center justify-between gap-2">

            {/* LEFT: Category Badge + Feature Badge */}
            <div className="min-w-0 flex flex-1 items-center gap-1.5 overflow-hidden pr-1">
              {(() => {
                const parts = (challenge.category || '').split('/');
                const parent = parts[0];
                const sub = parts.slice(1).join('/');
                return (
                  <div className="flex items-center gap-1 min-w-0">
                    <div
                      title={parent}
                      className={`min-w-0 truncate whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-opacity duration-400
                      ${isAnySolved
                        ? `${categoryBadgeColor} opacity-60`
                        : categoryBadgeColor}`}
                    >
                      {parent}
                    </div>
                    {sub && (
                      <span className="min-w-0 truncate text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                        / {sub}
                      </span>
                    )}
                  </div>
                );
              })()}

              {/* Feature Badge (T / S / TS) */}
              {featureBadge && (
                <span className="shrink-0 rounded-full bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-300">
                  {featureBadge}
                </span>
              )}
            </div>

            {/* RIGHT: Points */}
            {/* mr-8 to avoid overlap with flag badge */}
            <div className={`shrink-0 text-base font-black leading-none tracking-tight transition-colors duration-400 ${isSolved ? 'mr-8' : isTeamSolved ? 'mr-8' : ''}
                ${isSolved
                ? 'text-emerald-400'
                : isTeamSolved
                  ? 'text-violet-400'
                  : 'text-[#F2C97D]'}`}>
              {challenge.points} <span className="text-[10px] font-bold opacity-60">pts</span>
            </div>
          </div>

          {/* Title */}
          <div className="mb-4 flex-1">
            <h3 className={`line-clamp-1 text-sm font-semibold leading-5 transition-colors duration-400 md:text-base md:leading-6
              ${isSolved
                ? 'text-slate-400 group-hover:text-emerald-300'
                : isTeamSolved
                  ? 'text-slate-400 group-hover:text-violet-300'
                  : 'text-white group-hover:text-[#F2C97D]'}`}>
              {challenge.title}
            </h3>
          </div>
        </div>

        {/* Footer Area */}
        <div className={`relative z-10 flex items-center justify-between border-t border-slate-800/70 pt-3 transition-colors duration-400 ${categoryBorderColor}`}>
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider">
            {isMaintenance ? (
              <span className="flex items-center gap-1.5 font-black text-amber-500">
                <AlertTriangle size={12} />
                Maintenance
              </span>
            ) : (
              <div className="flex items-center">
                <span className={`text-[11px] font-semibold tracking-[0.2em] ${diffTextColor}`}>
                  {normalizedDiff}
                </span>
              </div>
            )}
          </div>

          {!isMaintenance && (
            <div className="flex items-center gap-3">
              {noFirstBlood ? (
                <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-orange-400">
                  <Flame size={11} className="fill-current" />
                  First Blood
                </span>
              ) : isRecentlyCreated ? (
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#C98A2C]">
                    <Sparkles size={11} />
                    New
                  </span>
                  <div className="h-3 w-[1px] bg-slate-700" />
                  <div className="text-[10px] font-mono text-slate-500">
                    {challenge.total_solves ?? 0} solves
                  </div>
                </div>
              ) : (
                <div className="text-[10px] font-mono text-slate-500">
                  {challenge.total_solves ?? 0} {challenge.total_solves === 1 ? 'solve' : 'solves'}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default memo(ChallengeCard);
