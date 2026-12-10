import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { aiAPI } from '@/services/api';
import type { Listing } from '@/types';
import ListingCard from './ListingCard';

interface SimilarListingsProps {
  listingId: string;
}

export const SimilarListings: React.FC<SimilarListingsProps> = ({ listingId }) => {
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!listingId) return;
    let cancelled = false;
    setLoading(true);
    aiAPI
      .getSimilarListings(listingId, 6)
      .then((res) => {
        if (!cancelled) {
          setItems(res.data?.items || []);
        }
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listingId]);

  if (!loading && items.length === 0) return null;

  return (
    <section className="mt-10 space-y-4">
      <div className="flex items-center gap-2">
        <div className="p-1.5 rounded-xl bg-plasma/15 text-plasma">
          <Sparkles size={16} />
        </div>
        <h2 className="text-lg sm:text-xl font-heading font-extrabold text-starlight">
          AI Санал болгох төстэй зарууд
        </h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl bg-void/40 border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item, idx) => (
            <ListingCard key={item.id} listing={item} index={idx} />
          ))}
        </div>
      )}
    </section>
  );
};
