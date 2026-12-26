import React, { useEffect, useState } from 'react';
import { BookOpen, Home, Plus, Sparkles, X } from 'lucide-react';
import type { ConcreteRarity, ThemeDefinition } from '@leilao/shared';
import {
  apiAddItemToTheme,
  apiCreateTheme,
  apiListThemesWithItems,
} from '../services/api';
import { soundEngine } from '../utils/soundEngine';

interface ThemesPageProps {
  onNavigate: (path: string) => void;
}

export const ThemesPage: React.FC<ThemesPageProps> = ({ onNavigate }) => {
  const [themes, setThemes] = useState<ThemeDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNewTheme, setShowNewTheme] = useState(false);
  const [showNewItem, setShowNewItem] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New Theme form
  const [themeTitle, setThemeTitle] = useState('');
  const [themeDesc, setThemeDesc] = useState('');
  const [themeIcon, setThemeIcon] = useState('🎯');

  // New Item form
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemEmoji, setItemEmoji] = useState('🔥');
  const [itemCategory, setItemCategory] = useState('destaque');
  const [itemRarity, setItemRarity] = useState<ConcreteRarity>('comum');
  const [itemScore, setItemScore] = useState(7);

  const loadThemes = async () => {
    setLoading(true);
    try {
      const list = await apiListThemesWithItems();
      setThemes(list);
      setSelectedId((prev) => prev ?? list[0]?.id ?? null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadThemes();
  }, []);

  const selectedTheme = themes.find((t) => t.id === selectedId) ?? themes[0] ?? null;

  const handleCreateTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await apiCreateTheme({
        title: themeTitle,
        description: themeDesc,
        icon: themeIcon || '🎯',
        criteria: [
          { key: 'qualidade', label: 'Qualidade', icon: '⭐', weight: 1 },
          { key: 'diversao', label: 'Diversão', icon: '🎉', weight: 1 },
          { key: 'estrutura', label: 'Estrutura', icon: '🏗️', weight: 1 },
          { key: 'criatividade', label: 'Criatividade', icon: '✨', weight: 1 },
          { key: 'combinacao', label: 'Combinação', icon: '🔗', weight: 1 },
        ],
      });
      soundEngine.playClick();
      setThemeTitle('');
      setThemeDesc('');
      setShowNewTheme(false);
      await loadThemes();
      setSelectedId(created.id);
      setFeedback(`Tema "${created.title}" salvo no banco! Adicione pelo menos 6 objetos para jogar com ele.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao criar tema.');
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTheme) return;
    setFeedback(null);
    try {
      const baseKeys = selectedTheme.criteria
        .filter((c) => c.key !== 'combinacao')
        .map((c) => c.key);
      const scores: Record<string, number> = {};
      for (const k of baseKeys) {
        scores[k] = itemRarity === 'cilada' ? -4 : itemScore;
      }

      await apiAddItemToTheme(selectedTheme.id, {
        name: itemName,
        description: itemDesc,
        category: itemCategory,
        rarity: itemRarity,
        emoji: itemEmoji || '📦',
        suggestedValue: itemRarity === 'lendario' ? 22 : itemRarity === 'raro' ? 16 : 10,
        scores,
        penalty: itemRarity === 'cilada' ? 12 : 0,
      });

      soundEngine.playClick();
      setItemName('');
      setItemDesc('');
      setShowNewItem(false);
      await loadThemes();
      setFeedback(`Objeto adicionado ao tema "${selectedTheme.shortTitle}"!`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao adicionar objeto.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 sm:py-10 space-y-6" data-testid="themes-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-white flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-[#84FF00]" />
            Banco de Temas ({themes.length})
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Explore os 15 temas oficiais (300 objetos) ou cadastre novos temas e objetos da sua
            turma direto no banco!
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewTheme((v) => !v)}
            className="btn-bid-primary px-5 py-2.5 rounded-full font-display text-sm font-black uppercase inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Novo Tema
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/menu')}
            className="px-4 py-2.5 rounded-full bg-[#111726] border border-white/12 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5"
          >
            <Home className="w-4 h-4 text-[#84FF00]" />
            Menu
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-[#132B06] border border-[#84FF00]/45 px-4 py-3 text-sm font-semibold text-[#C5FF87] flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Fechar">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showNewTheme && (
        <form
          onSubmit={handleCreateTheme}
          className="card-arena rounded-3xl p-5 border border-[#84FF00]/45 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-400 mb-1">Emoji</label>
            <input
              type="text"
              maxLength={4}
              value={themeIcon}
              onChange={(e) => setThemeIcon(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#080B13] border border-white/15 text-center text-xl"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold text-slate-400 mb-1">Título do Desafio</label>
            <input
              type="text"
              required
              minLength={4}
              value={themeTitle}
              onChange={(e) => setThemeTitle(e.target.value)}
              placeholder="Ex: Quem monta o melhor churrasco na laje?"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#080B13] border border-white/15 text-sm text-white"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold text-slate-400 mb-1">Descrição</label>
            <input
              type="text"
              required
              minLength={6}
              value={themeDesc}
              onChange={(e) => setThemeDesc(e.target.value)}
              placeholder="Uma frase engraçada sobre o desafio..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#080B13] border border-white/15 text-sm text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full btn-bid-primary py-2.5 rounded-full font-display text-sm font-black uppercase"
            >
              Salvar Tema
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card-arena rounded-3xl p-10 text-center text-slate-400">
          Carregando temas e objetos...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Theme List Sidebar */}
          <div className="lg:col-span-4 space-y-2 max-h-[68vh] overflow-y-auto pr-1">
            {themes.map((t) => {
              const active = selectedTheme?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition ${
                    active
                      ? 'bg-[#132B06] border-[#84FF00] text-white'
                      : 'bg-[#111726] border-white/8 text-slate-300 hover:bg-[#182136]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl shrink-0">{t.icon}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{t.shortTitle}</div>
                      <div className="text-[11px] text-slate-400">
                        {t.items.length} objetos • {t.synergies.length} combos
                      </div>
                    </div>
                  </div>
                  {t.isCustom && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFD028]/20 text-[#FFD028] text-[10px] font-bold">
                      Custom
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Theme Detail */}
          {selectedTheme && (
            <div className="lg:col-span-8 card-arena rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{selectedTheme.icon}</span>
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black text-white leading-tight">
                      {selectedTheme.title}
                    </h2>
                    <p className="text-sm text-slate-400 mt-0.5">{selectedTheme.description}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNewItem((v) => !v)}
                  className="px-4 py-2 rounded-full bg-[#182136] hover:bg-[#233152] border border-[#84FF00]/50 text-[#84FF00] text-xs font-extrabold uppercase inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar Objeto
                </button>
              </div>

              {showNewItem && (
                <form
                  onSubmit={handleAddItem}
                  className="rounded-2xl bg-[#080B13] border border-[#84FF00]/35 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3"
                >
                  <input
                    type="text"
                    maxLength={4}
                    value={itemEmoji}
                    onChange={(e) => setItemEmoji(e.target.value)}
                    placeholder="Emoji"
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#111726] border border-white/15 text-center text-lg"
                  />
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="Nome do objeto"
                    className="sm:col-span-5 px-3 py-2 rounded-xl bg-[#111726] border border-white/15 text-sm text-white"
                  />
                  <select
                    value={itemRarity}
                    onChange={(e) => setItemRarity(e.target.value as ConcreteRarity)}
                    className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#111726] border border-white/15 text-sm text-white"
                  >
                    <option value="comum">Comum</option>
                    <option value="raro">Raro</option>
                    <option value="lendario">Lendário</option>
                    <option value="cilada">Cilada (-12)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={itemScore}
                    onChange={(e) => setItemScore(Number(e.target.value))}
                    title="Nota base por critério (1-10)"
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#111726] border border-white/15 text-sm text-white text-center"
                  />
                  <input
                    type="text"
                    required
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    placeholder="Descrição engraçada do objeto..."
                    className="sm:col-span-7 px-3 py-2 rounded-xl bg-[#111726] border border-white/15 text-sm text-white"
                  />
                  <input
                    type="text"
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value)}
                    placeholder="Categoria"
                    className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#111726] border border-white/15 text-sm text-white"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 btn-bid-primary py-2 rounded-full font-display text-xs font-black uppercase"
                  >
                    Salvar
                  </button>
                </form>
              )}

              {/* Synergies */}
              {selectedTheme.synergies.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FFD028]" />
                    Combos de Sinergia ({selectedTheme.synergies.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedTheme.synergies.map((syn) => (
                      <span
                        key={syn.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#132B06] border border-[#84FF00]/35 text-xs font-bold text-[#C5FF87]"
                      >
                        <span>{syn.badgeEmoji}</span>
                        {syn.name} (+{syn.bonusPoints})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Items Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {selectedTheme.items.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-3 border flex items-start gap-3 ${
                      item.rarity === 'cilada'
                        ? 'bg-[#250C15] border-[#FF3B5C]/40'
                        : item.rarity === 'lendario'
                          ? 'bg-[#211A0A] border-[#FFD028]/40'
                          : item.rarity === 'raro'
                            ? 'bg-[#0E1E33] border-[#38BDF8]/35'
                            : 'bg-[#0B101D] border-white/8'
                    }`}
                  >
                    <span className="text-3xl leading-none shrink-0">{item.emoji}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white leading-tight">{item.name}</div>
                      <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                        {item.description}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase">
                        <span className="px-2 py-0.5 rounded-full bg-white/8 text-slate-200">
                          {item.rarity}
                        </span>
                        <span className="text-slate-400">{item.category}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
