import React, { useState } from 'react';
import { Sparkles, Bot, TrendingUp, CheckCircle2, Camera, ShieldCheck, AlertTriangle } from 'lucide-react';
import { aiAPI } from '@/services/api';

interface AiAssistantPanelProps {
  type: string;
  category?: string;
  district: string;
  khoroo?: string;
  location?: string;
  title?: string;
  description?: string;
  areaSqm: string | number;
  rooms?: string | number;
  floor?: string | number;
  totalFloors?: string | number;
  price?: string | number;
  highlights?: string[];
  images?: string[];
  excludeListingId?: string;
  onDescriptionGenerated: (desc: string) => void;
  onTitleSuggested?: (title: string) => void;
  onConditionSuggested?: (condition: string) => void;
}

export const AiListingAssistant: React.FC<AiAssistantPanelProps> = ({
  type,
  category,
  district,
  khoroo,
  location,
  title,
  description,
  areaSqm,
  rooms,
  floor,
  totalFloors,
  price,
  highlights = [],
  images = [],
  excludeListingId,
  onDescriptionGenerated,
  onTitleSuggested,
  onConditionSuggested,
}) => {
  const [loadingDesc, setLoadingDesc] = useState(false);
  const [estimatingPrice, setEstimatingPrice] = useState(false);
  const [analyzingImages, setAnalyzingImages] = useState(false);
  const [moderating, setModerating] = useState(false);

  const [priceData, setPriceData] = useState<any>(null);
  const [visionData, setVisionData] = useState<any>(null);
  const [moderationData, setModerationData] = useState<any>(null);

  const handleGenerateDesc = async () => {
    if (!areaSqm || Number(areaSqm) <= 0) {
      alert('AI тайлбар бичүүлэхийн тулд эхлээд талбай (м.кв)-аа оруулна уу.');
      return;
    }

    setLoadingDesc(true);
    try {
      const res = await aiAPI.generateDescription({
        type,
        category,
        district,
        khoroo,
        location,
        areaSqm: Number(areaSqm),
        rooms: rooms ? Number(rooms) : undefined,
        floor: floor ? Number(floor) : undefined,
        totalFloors: totalFloors ? Number(totalFloors) : undefined,
        price: price ? Number(price) : undefined,
        highlights: [
          ...highlights,
          ...(visionData?.detectedFeatures || []),
        ].filter(Boolean),
      });

      if (res.data?.description) {
        onDescriptionGenerated(res.data.description);
      }
    } catch (err) {
      console.error(err);
      alert('Тайлбар үүсгэхэд алдаа гарлаа. Дахин оролдоно уу.');
    } finally {
      setLoadingDesc(false);
    }
  };

  const handleEstimatePrice = async () => {
    if (!areaSqm || Number(areaSqm) <= 0) {
      alert('Үнэлгээ хийхийн тулд эхлээд талбай (м.кв)-аа оруулна уу.');
      return;
    }

    setEstimatingPrice(true);
    try {
      const res = await aiAPI.estimatePrice({
        type,
        category,
        district,
        khoroo,
        areaSqm: Number(areaSqm),
        rooms: rooms ? Number(rooms) : undefined,
        price: price ? Number(price) : undefined,
      });

      setPriceData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setEstimatingPrice(false);
    }
  };

  const handleAnalyzeImages = async () => {
    if (!images || images.length === 0) {
      alert('Зургийн AI шинжилгээ хийхийн тулд эхлээд дор хаяж 1 зураг оруулна уу.');
      return;
    }

    setAnalyzingImages(true);
    try {
      const res = await aiAPI.analyzeImages({
        imageUrls: images,
        type,
        category,
      });
      setVisionData(res.data);
    } catch (err) {
      console.error(err);
      alert('Зураг шинжлэхэд алдаа гарлаа.');
    } finally {
      setAnalyzingImages(false);
    }
  };

  const handleModerate = async () => {
    if (!title && !description) {
      alert('Шалгахын тулд эхлээд зарын гарчиг эсвэл тайлбараа оруулна уу.');
      return;
    }

    setModerating(true);
    try {
      const res = await aiAPI.moderateListing({
        title: title || location || 'Үл хөдлөх хөрөнгө',
        description: description || '',
        type,
        category,
        district,
        areaSqm: areaSqm ? Number(areaSqm) : undefined,
        price: price ? Number(price) : undefined,
        images,
        excludeListingId,
      });
      setModerationData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setModerating(false);
    }
  };

  return (
    <div className="rounded-2xl p-4 bg-plasma/10 dark:bg-plasma/15 border border-plasma/30 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-plasma/20 text-plasma">
            <Bot size={18} />
          </div>
          <div>
            <span className="font-extrabold text-xs sm:text-sm text-indigo-950 dark:text-purple-100 block">
              Vmax AI Ухаалаг Туслах
            </span>
            <span className="text-[10px] text-slate-600 dark:text-nebula-text">
              Үнэлгээ • Зураг таних • Давхардал шалгах • Тайлбар
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {images && images.length > 0 && (
            <button
              type="button"
              onClick={handleAnalyzeImages}
              disabled={analyzingImages}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold border border-slate-300 dark:border-white/20 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Camera size={14} className="text-sky-600 dark:text-sky-400" />
              <span>{analyzingImages ? 'Таниж байна...' : 'Зурагнаас таних'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleModerate}
            disabled={moderating}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold border border-slate-300 dark:border-white/20 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <ShieldCheck size={14} className="text-amber-600 dark:text-amber-400" />
            <span>{moderating ? 'Шалгаж байна...' : 'Зарын шалгалт'}</span>
          </button>

          <button
            type="button"
            onClick={handleEstimatePrice}
            disabled={estimatingPrice}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold border border-slate-300 dark:border-white/20 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <TrendingUp size={14} className="text-emerald-600 dark:text-emerald-400" />
            <span>{estimatingPrice ? 'Тооцоолж байна...' : 'Зах зээлийн үнэлгээ'}</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateDesc}
            disabled={loadingDesc}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-plasma to-nova text-white text-white-force text-xs font-bold shadow-md shadow-plasma/30 hover:scale-[1.02] active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} className="text-white-force animate-pulse" />
            <span className="text-white-force">{loadingDesc ? 'AI бичиж байна...' : '✨ AI-аар тайлбар бичүүлэх'}</span>
          </button>
        </div>
      </div>

      {/* Vision AI Results Card */}
      {visionData && (
        <div className="mt-2 p-3.5 rounded-xl bg-slate-50 dark:bg-void/90 border border-sky-500/30 text-xs space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
              <Camera size={14} /> Зураг шинжилгээний үр дүн
            </span>
            <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 font-bold text-[10px]">
              Төлөв: {visionData.condition}
            </span>
          </div>

          {visionData.roomTags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {visionData.roomTags.map((tag: string, i: number) => (
                <span key={i} className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 font-medium">
                  {tag}
                </span>
              ))}
              {visionData.detectedFeatures?.map((f: string, i: number) => (
                <span key={`f-${i}`} className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-medium">
                  ✓ {f}
                </span>
              ))}
            </div>
          )}

          {visionData.qualityIssues?.length > 0 && (
            <div className="text-amber-700 dark:text-amber-400 text-[11px]">
              ⚠️ {visionData.qualityIssues.join(' • ')}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {visionData.suggestedTitle && onTitleSuggested && (
              <button
                type="button"
                onClick={() => onTitleSuggested(visionData.suggestedTitle)}
                className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-bold hover:bg-sky-700 cursor-pointer"
              >
                Гарчигт ашиглах: &ldquo;{visionData.suggestedTitle}&rdquo;
              </button>
            )}
            {visionData.condition && onConditionSuggested && (
              <button
                type="button"
                onClick={() => onConditionSuggested(visionData.condition)}
                className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white text-[11px] font-bold cursor-pointer"
              >
                Төлөв сонгох ({visionData.condition})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Moderation & Duplicate Check Card */}
      {moderationData && (
        <div
          className={`mt-2 p-3.5 rounded-xl border text-xs space-y-1.5 shadow-sm ${
            moderationData.status === 'safe'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : moderationData.status === 'warning'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
              : 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-300'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1.5">
              {moderationData.status === 'safe' ? <ShieldCheck size={15} /> : <AlertTriangle size={15} />}
              {moderationData.status === 'safe'
                ? 'Зар цэвэрхэн, давхардалгүй баталгаажлаа'
                : `Анхааруулга (Эрсдэлийн оноо: ${moderationData.riskScore}/100)`}
            </span>
          </div>
          {moderationData.warnings?.length > 0 && (
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
              {moderationData.warnings.map((w: string, i: number) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Market Price Assessment Card */}
      {priceData && (
        <div className="mt-2 p-3.5 rounded-xl bg-slate-50 dark:bg-void/90 border border-slate-300 dark:border-white/10 text-xs space-y-2 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-nebula-text">
              {district || 'Тухайн'} дүүргийн дундаж м.кв үнэ:
            </span>
            <span className="font-extrabold text-plasma text-sm">
              {(priceData.avgPerSqm / 1000000).toFixed(2)} сая ₮
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-nebula-text">
              Тооцоолсон зах зээлийн жишиг үнэ:
            </span>
            <span className="font-extrabold text-slate-900 dark:text-white text-sm">
              {(priceData.recommendedPrice / 1000000).toFixed(1)} сая ₮
            </span>
          </div>

          {priceData.source === 'database_comps' && (
            <div className="text-[11px] text-slate-600 dark:text-nebula-text">
              📊 Платформ дээрх ижил төрлийн <strong>{priceData.compsCount}</strong> бодит зарын дата дээр үндэслэсэн
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
            <span>{priceData.message}</span>
          </div>
        </div>
      )}
    </div>
  );
};
