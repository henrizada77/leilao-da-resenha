import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Gamepad2, Megaphone, RotateCcw, Trophy, X, Zap } from 'lucide-react';
import { LIVE_TAUNTS } from '@leilao/shared';
import { soundEngine } from '../utils/soundEngine';

interface AntiTediumWidgetProps {
  onSendTaunt?: (emoji: string, text: string) => void;
  onClose: () => void;
}

const RECORD_KEY = 'leilao_antitedio_record_v1';

interface TargetCell {
  index: number;
  kind: 'gavel' | 'gem' | 'cash' | 'trap';
  emoji: string;
  points: number;
}

const QUIZ_QUESTIONS = [
  {
    q: 'Num churrasco de domingo raiz, o que desaparece da mesa em menos de 30 segundos?',
    options: ['Pão de alho quentinho', 'Salada de rúcula', 'Guardanapo'],
    answer: 0,
    roast: 'Acertou! Pão de alho mal chega na tábua e já sumiu!',
  },
  {
    q: 'Qual o maior risco de dar R$ 25 numa Caixa Misteriosa?',
    options: ['Ganhar 2 piscinas', 'Tirar um Vizinho Inconveniente (-14 pts)', 'Resetar o servidor'],
    answer: 1,
    roast: 'Clássico! Quem nunca torrou o orçamento numa cilada?',
  },
  {
    q: 'Qual combinação dá o Combo "Dominguinho Raiz" no tema Melhor Quintal?',
    options: ['Rede + Papagaio', 'Churrasqueira + Cervejeira', 'Banheiro Químico + Piscina'],
    answer: 1,
    roast: 'Na mosca! +18 pontos garantidos pra quem fecha esse combo!',
  },
  {
    q: 'Num apocalipse zumbi, qual arma NÃO atrai uma horda inteira pelo barulho?',
    options: ['Carro com alarme disparado', 'Katana silenciosa', 'Megafone no talo'],
    answer: 1,
    roast: 'Sobrevivente raiz! Silêncio vale ouro no apocalipse.',
  },
  {
    q: 'Se você guarda R$ 100 e compra 0 objetos, quantos pontos faz na técnica?',
    options: ['100 pontos de economia', 'Zero! Mão de vaca não leva troféu', '50 pontos de bônus'],
    answer: 1,
    roast: 'Exato! Economizar só dá bônus se você comprar pelo menos 2 itens.',
  },
  {
    q: 'Qual o pior item possível no tema Melhor Encontro Romântico?',
    options: ['Fondue de chocolate', 'Ex sentado na mesa ao lado', 'Piquenique no mirante'],
    answer: 1,
    roast: 'Climão nuclear! -15 pontos instantâneos na mesa.',
  },
  {
    q: 'No modo MD3, o que acontece com o saldo quando começa a Rodada 2?',
    options: ['Continua o que sobrou', 'Todo mundo ganha R$ 100 novinhos', 'Começa com R$ 50'],
    answer: 1,
    roast: 'Isso aí! Saldo zerado em R$ 100 a cada tema e pontos acumulados!',
  },
  {
    q: 'Qual é o verdadeiro milagre no tema Mega Festival de Música?',
    options: ['Água a R$ 35', 'Banheiro limpo e SEM FILA', 'Lama até o joelho'],
    answer: 1,
    roast: 'Item lendário absoluto! Quem já foi em festival sabe.',
  },
];

function spawnTarget(): TargetCell {
  const index = Math.floor(Math.random() * 9);
  const roll = Math.random();
  if (roll < 0.22) return { index, kind: 'trap', emoji: '🤡', points: -15 };
  if (roll < 0.38) return { index, kind: 'gem', emoji: '💎', points: 25 };
  if (roll < 0.68) return { index, kind: 'cash', emoji: '💵', points: 15 };
  return { index, kind: 'gavel', emoji: '🔨', points: 10 };
}

export const AntiTediumWidget: React.FC<AntiTediumWidgetProps> = ({
  onSendTaunt,
  onClose,
}) => {
  const [tab, setTab] = useState<'game' | 'quiz' | 'taunts'>('game');

  // Mini-game: Caça-Martelo (15s reflex arcade)
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [target, setTarget] = useState<TargetCell | null>(null);
  const [record, setRecord] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(RECORD_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });

  // Quiz Resenha
  const [quizIdx, setQuizIdx] = useState(() => Math.floor(Math.random() * QUIZ_QUESTIONS.length));
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);

  // Taunt feedback
  const [sentTaunt, setSentTaunt] = useState<string | null>(null);

  useEffect(() => {
    if (!playing) return;
    setTarget(spawnTarget());

    const spawnInterval = setInterval(() => {
      setTarget(spawnTarget());
    }, 820);

    const countdownInterval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPlaying(false);
          setTarget(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(countdownInterval);
    };
  }, [playing]);

  useEffect(() => {
    if (score > record) {
      setRecord(score);
      try {
        localStorage.setItem(RECORD_KEY, String(score));
      } catch {
        // ignore
      }
    }
  }, [score, record]);

  const startReflexGame = () => {
    soundEngine.playClick();
    setScore(0);
    setCombo(0);
    setTimeLeft(15);
    setPlaying(true);
  };

  const handleCellHit = (idx: number) => {
    if (!playing || !target || target.index !== idx) return;
    if (target.kind === 'trap') {
      soundEngine.playNoBid();
      setScore((s) => Math.max(0, s + target.points));
      setCombo(0);
    } else {
      soundEngine.playBid(Math.min(25, combo + 3));
      const bonus = combo >= 3 ? 5 : 0;
      setScore((s) => s + target.points + bonus);
      setCombo((c) => c + 1);
    }
    setTarget(spawnTarget());
  };

  const currentQuiz = QUIZ_QUESTIONS[quizIdx % QUIZ_QUESTIONS.length];

  const handleQuizAnswer = (optIdx: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(optIdx);
    if (optIdx === currentQuiz.answer) {
      soundEngine.playBid(12);
      setQuizStreak((s) => s + 1);
    } else {
      soundEngine.playNoBid();
      setQuizStreak(0);
    }
  };

  const nextQuiz = () => {
    soundEngine.playClick();
    setQuizPicked(null);
    setQuizIdx((i) => (i + 1) % QUIZ_QUESTIONS.length);
  };

  const triggerTaunt = (emoji: string, text: string) => {
    if (!onSendTaunt) return;
    soundEngine.playClick();
    onSendTaunt(emoji, text);
    setSentTaunt(text);
    setTimeout(() => setSentTaunt(null), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#04070E]/82 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0.9, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.16 }}
        onClick={(e) => e.stopPropagation()}
        data-testid="antitedio-modal"
        className="w-full sm:max-w-lg bg-[#0E1422] border border-[#84FF00]/40 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#090E1A] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#132B06] border border-[#84FF00]/50 flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 text-[#84FF00]" />
            </div>
            <div>
              <h2 className="font-display text-xl font-black text-white leading-none">
                Central Antitédio
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Passe o tempo enquanto a mesa decide — sem sair da partida!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-200"
            aria-label="Fechar Antitédio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Mode Tabs */}
        <div className="px-4 pt-3 pb-2 bg-[#0B101D] border-b border-white/8 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('game')}
            className={`py-2 px-2 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
              tab === 'game'
                ? 'bg-[#84FF00] text-[#071103]'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Caça-Martelo
          </button>
          <button
            type="button"
            onClick={() => setTab('quiz')}
            className={`py-2 px-2 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
              tab === 'quiz'
                ? 'bg-[#84FF00] text-[#071103]'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            Quiz Resenha
          </button>
          <button
            type="button"
            onClick={() => setTab('taunts')}
            className={`py-2 px-2 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
              tab === 'taunts'
                ? 'bg-[#84FF00] text-[#071103]'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            Zoeira Ao Vivo
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {tab === 'game' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="px-3 py-1 rounded-full bg-[#132B06] text-[#84FF00] tabular-nums">
                  Pontos: {score} {combo >= 3 ? `🔥 x${combo}` : ''}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/8 text-white tabular-nums">
                  ⏱ {timeLeft}s
                </span>
                <span className="px-3 py-1 rounded-full bg-[#2B2007] text-[#FFD028] inline-flex items-center gap-1 tabular-nums">
                  <Trophy className="w-3.5 h-3.5" /> Recorde: {record}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {Array.from({ length: 9 }, (_, idx) => {
                  const active = playing && target?.index === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleCellHit(idx)}
                      className={`h-20 rounded-2xl border-2 flex flex-col items-center justify-center transition ${
                        active
                          ? target.kind === 'trap'
                            ? 'bg-[#3A0E1B] border-[#FF3B5C] scale-105'
                            : 'bg-[#132B06] border-[#84FF00] scale-105 shadow-[0_0_20px_rgba(132,255,0,0.25)]'
                          : 'bg-[#090E1A] border-white/10'
                      }`}
                    >
                      {active ? (
                        <>
                          <span className="text-3xl leading-none">{target.emoji}</span>
                          <span
                            className={`text-[10px] font-black mt-1 ${
                              target.kind === 'trap' ? 'text-[#FF8599]' : 'text-[#84FF00]'
                            }`}
                          >
                            {target.points > 0 ? `+${target.points}` : target.points}
                          </span>
                        </>
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-white/10" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-400">
                  Acerte 🔨 💵 💎 e desvie da cilada 🤡!
                </p>
                <button
                  type="button"
                  onClick={startReflexGame}
                  className="btn-bid-primary px-5 py-2 rounded-full font-display text-xs font-black uppercase inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {playing ? 'Reiniciar' : 'Jogar (15s)'}
                </button>
              </div>
            </div>
          )}

          {tab === 'quiz' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-400">Quiz Relâmpago da Resenha</span>
                <span className="px-2.5 py-1 rounded-full bg-[#132B06] text-[#84FF00]">
                  🔥 Sequência: {quizStreak}
                </span>
              </div>

              <div className="rounded-2xl bg-[#090E1A] border border-white/10 p-4">
                <p className="font-bold text-white text-base leading-snug">{currentQuiz.q}</p>
              </div>

              <div className="space-y-2">
                {currentQuiz.options.map((opt, idx) => {
                  const answered = quizPicked !== null;
                  const isCorrect = idx === currentQuiz.answer;
                  const isChosen = idx === quizPicked;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={answered}
                      onClick={() => handleQuizAnswer(idx)}
                      className={`w-full px-4 py-3 rounded-2xl border text-left text-sm font-bold transition ${
                        answered && isCorrect
                          ? 'bg-[#132B06] border-[#84FF00] text-[#84FF00]'
                          : answered && isChosen && !isCorrect
                            ? 'bg-[#3A0E1B] border-[#FF3B5C] text-[#FF8599]'
                            : 'bg-[#111726] border-white/12 text-slate-200 hover:border-[#84FF00]/50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizPicked !== null && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs font-semibold text-[#C5FF87]">{currentQuiz.roast}</span>
                  <button
                    type="button"
                    onClick={nextQuiz}
                    className="btn-bid-primary px-4 py-2 rounded-full text-xs font-black uppercase shrink-0"
                  >
                    Próxima
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'taunts' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                Dispare uma provocação ao vivo — aparece em balão flutuante na tela de{' '}
                <strong className="text-[#84FF00]">todos os jogadores da sala</strong>!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LIVE_TAUNTS.map((taunt) => (
                  <button
                    key={taunt.text}
                    type="button"
                    disabled={!onSendTaunt}
                    onClick={() => triggerTaunt(taunt.emoji, taunt.text)}
                    className="px-3.5 py-3 rounded-2xl bg-[#111726] hover:bg-[#19243D] border border-white/12 hover:border-[#84FF00]/60 text-left flex items-center gap-2.5 transition disabled:opacity-45"
                  >
                    <span className="text-2xl leading-none shrink-0">{taunt.emoji}</span>
                    <span className="text-xs font-bold text-white leading-tight">{taunt.text}</span>
                  </button>
                ))}
              </div>

              {sentTaunt && (
                <div className="text-center text-xs font-extrabold text-[#84FF00]">
                  📣 Enviado para a mesa: “{sentTaunt}”
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
