import { useEffect, useState } from 'react';
import { Newspaper, ExternalLink } from 'lucide-react';
import { Panel } from './DashboardPanels';
import type { NewsItem } from '../types';
import { apiFetch } from '../api';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

export function NewsFeed() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchNews() {
      try {
        const res = await apiFetch(`${API}/api/news`);
        if (res.ok) {
          const data = await res.json();
          setNews(data);
        }
      } catch (error) {
        console.error('Haberler yüklenemedi:', error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchNews();
    // Haberleri her 5 dakikada bir güncelle
    const interval = setInterval(fetchNews, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Panel title="Piyasa Haberleri" subtitle="Borsa ve piyasayı etkileyebilecek filtrelenmiş haberler" icon={<Newspaper className="h-5 w-5" />}>
      <div className="space-y-3 min-h-[360px] max-h-[520px] overflow-y-auto pr-2 custom-scrollbar">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-arena-textMuted">
            Haberler yükleniyor...
          </div>
        ) : news.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-arena-textMuted">
            Haber bulunamadı.
          </div>
        ) : (
          news.map((item, index) => (
            <a 
              key={`${item.source ?? 'x'}-${index}-${item.link}`} 
              href={item.link} 
              target="_blank" 
              rel="noopener noreferrer"
              className="block rounded-xl border border-arena-border p-4 hover:bg-arena-hoverBg transition-colors group"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {item.source && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                    {item.source}
                  </span>
                )}
                <span className="text-[10px] text-arena-textMuted uppercase font-medium tracking-wider">
                  {item.pubDate && !isNaN(new Date(item.pubDate).getTime()) 
                    ? new Date(item.pubDate).toLocaleString('tr-TR') 
                    : 'Güncel'}
                </span>
              </div>
              <h4 className="text-sm font-semibold text-arena-text group-hover:text-arena-primary transition-colors pr-6 relative">
                {item.title}
                <ExternalLink className="absolute right-0 top-0.5 h-4 w-4 text-arena-textMuted opacity-0 group-hover:opacity-100 transition-opacity" />
              </h4>
              <p className="mt-2 text-xs text-arena-textSecondary line-clamp-3 leading-relaxed">
                {item.description}
              </p>
            </a>
          ))
        )}
      </div>
    </Panel>
  );
}
