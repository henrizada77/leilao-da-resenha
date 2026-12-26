import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Home,
  Search,
  Trophy,
} from 'lucide-react';
import type { MatchHistoryDetail, MatchHistorySummary } from '@leilao/shared';
import { apiGetMatchDetail, apiListMatches } from '../services/api';

interface HistoryPageProps {
  onNavigate: (path: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onNavigate }) => {
  const [matches, setMatches] = useState<MatchHistorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState<'ALL' | 'MD1' | 'MD3'>('ALL');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailsCache, setDetailsCache] = useState<Record<string, MatchHistoryDetail>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiListMatches({ mode: modeFilter, q: search, limit: 40 })
      .then((list) => {
        if (active) setMatches(list);
      })
      .catch(() => {
        if (active) setMatches([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [modeFilter, search]);

  const toggleExpand = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    if (!detailsCache[id]) {
      try {
        const detail = await apiGetMatchDetail(id);
        setDetailsCache((prev) => ({ ...prev, [id]: detail }));
      } catch {
        // ignore
      }
    }
  };

  return (
    <div
      className="relative max-w-6xl mx-auto px-4 lg:px-6 py-8 sm:py-12 pb-28 space-y-6"
      data-testid="history-page"
    >
      {/* Header matching collage */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-4xl font-black text-white flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-[#84FF00]" />
          Histórico de Partidas
        </h1>

        <div className="inline-flex rounded-full bg-[#111726] border border-white/10 p-1 self-start">
          {(['ALL', 'MD1', 'MD3'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                modeFilter === m ? 'bg-[#84FF00] text-[#071103]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {m === 'ALL' ? 'Todos' : m}
            </button>
          ))}
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por código da sala ou campeão..."
          className="w-full pl-11 pr-4 py-3 rounded-full bg-[#111726] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:border-[#84FF00] focus:outline-none"
        />
      </div>

      {/* Match List */}
      {loading ? (
        <div className="card-arena rounded-3xl p-10 text-center text-slate-400">
          Carregando histórico salvo no banco de dados...
        </div>
      ) : matches.length === 0 ? (
        <div className="card-arena rounded-3xl p-10 text-center space-y-3">
          <div className="text-5xl">🏆</div>
          <h2 className="font-display text-2xl font-black text-white">
            Nenhuma partida registrada ainda
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Assim que uma partida terminar, o campeão, as coleções e os prêmios especiais ficam
            salvos automaticamente aqui!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {matches.map((match) => {
            const firstTheme = match.themesPlayed[0];
            const dateStr = new Date(match.finishedAt).toLocaleDateString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const expanded = expandedId === match.id;
            const detail = detailsCache[match.id];

            return (
              <div
                key={match.id}
                data-testid={`history-match-${match.roomCode}`}
                className="card-arena rounded-2xl overflow-hidden border border-white/10 hover:border-[#84FF00]/35 transition"
              >
                <button
                  type="button"
                  onClick={() => void toggleExpand(match.id)}
                  className="w-full p-4 flex items-center justify-between gap-4 text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-[#182136] border border-white/10 flex items-center justify-center text-3xl shrink-0">
                      {firstTheme?.icon ?? '🔨'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-bold text-slate-400">
                        #{match.roomCode} • {match.mode} • {dateStr}
                      </div>
                      <div className="font-bold text-base sm:text-lg text-white truncate">
                        {firstTheme?.themeTitle ?? 'Partida Leilão da Resenha'}
                        {match.themesPlayed.length > 1 && ` (+${match.themesPlayed.length - 1})`}
                      </div>
                      <div className="text-xs text-slate-400">
                        {match.playersSummary.length} jogadores participantes
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="inline-flex items-center gap-1.5 font-bold text-sm sm:text-base text-white">
                        <Trophy className="w-4 h-4 text-[#FFD028]" />
                        {match.winnerAvatar} {match.winnerName}
                      </div>
                      <div className="text-xs font-extrabold text-[#84FF00] tabular-nums">
                        {match.winnerScore} pts
                      </div>
                    </div>
                    {expanded ? (
                      <ChevronUp className="w-5 h-5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-white/8 bg-[#0B101D] space-y-4">
                    <div className="space-y-1.5">
                      {match.playersSummary.map((p) => (
                        <div
                          key={`${match.id}-${p.rank}-${p.nickname}`}
                          className="flex items-center justify-between text-xs sm:text-sm px-3 py-2 rounded-xl bg-[#111726]"
                        >
                          <span className="font-bold text-white">
                            {p.rank}º {p.avatar} {p.nickname}
                          </span>
                          <span className="text-slate-300 tabular-nums">
                            {p.itemsCount} itens • R$ {p.spent} gastos •{' '}
                            <strong className="text-[#84FF00]">{p.totalScore} pts</strong>
                          </span>
                        </div>
                      ))}
                    </div>

                    {detail && detail.roundsDetail.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {detail.roundsDetail.map((r) => (
                          <span
                            key={r.roundNumber}
                            className="px-3 py-1 rounded-full bg-white/5 text-slate-300"
                          >
                            Rodada {r.roundNumber}: {r.themeIcon} {r.themeTitle}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Back to Menu lime-bordered pill matching collage */}
      <div className="pt-4 flex justify-center relative z-10">
        <button
          type="button"
          onClick={() => onNavigate('/menu')}
          className="px-8 py-3.5 rounded-full bg-[#111726] hover:bg-[#192338] border-2 border-[#84FF00]/60 text-white font-display text-sm font-black uppercase tracking-wide inline-flex items-center gap-2 transition shadow-lg"
        >
          <Home className="w-4 h-4 text-[#84FF00]" />
          Voltar para o Menu
        </button>
      </div>

      {/* Cheering Arena Crowd Silhouette along bottom matching collage */}
      <svg
        className="pointer-events-none fixed bottom-0 inset-x-0 w-full h-24 opacity-25 z-0"
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 120V78C22 65 44 52 60 66C76 42 96 34 114 58C130 48 148 36 164 62C184 30 212 38 228 66C246 46 270 40 288 62C310 34 338 30 356 64C376 44 398 48 416 68C438 32 468 38 488 64C508 42 534 34 552 62C574 28 604 34 624 64C646 40 672 44 692 68C714 34 742 28 762 60C782 44 808 38 826 64C848 30 878 36 898 66C920 42 946 38 966 64C988 34 1018 30 1038 62C1058 44 1084 40 1104 66C1126 36 1158 42 1178 68L1200 56V120H0Z"
          fill="#1D2A45"
        />
      </svg>
    </div>
  );
};
