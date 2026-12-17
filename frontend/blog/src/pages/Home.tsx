import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Search, ChevronRight, Loader2, Sparkles, ArrowRight, Heart, LayoutDashboard } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../hooks/useAuth';
import { CATEGORY_COLORS, getCategoryAccent } from '../features/articles/article.constants';
import { useArticleList } from '../features/articles/useArticleList';
import { useCategories } from '../features/articles/useCategories';
import { dataService, studentMode } from '../services/dataService';
import { Article } from '../types';
import { getApiErrorMessage } from '../api/errors';

const headline = '在文字间寻找共鸣，让灵感在此汇流'

function TypedTitle() {
  const [length, setLength] = useState(0)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number
    function start() {
      clearTimeout(timer)
      if (motion.matches) return setLength(headline.length)
      let n = 0
      let deleting = false
      function tick() {
        n += deleting ? -1 : 1
        setLength(n)
        if (n === headline.length) deleting = true
        if (!n) deleting = false
        const delay = n === headline.length ? 3200 : !n ? 500 : deleting ? 65 : headline[n-1] === '，' ? 410 : 155
        timer = window.setTimeout(tick, delay)
      }
      tick()
    }
    start()
    motion.addEventListener('change', start)
    return () => { clearTimeout(timer); motion.removeEventListener('change', start) }
  }, [])
  return (
    <h1 aria-label={headline} className="font-serif text-[45px] leading-[75px] font-bold tracking-tight text-gray-900">
      <span aria-hidden="true"><span className="forum-typing">{headline.slice(0,length)}</span><span style={{visibility:'hidden'}}>{headline.slice(length)}</span></span>
    </h1>
  )
}

function DuskBackground() {
  const layer = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = layer.current!
    const hero = root.parentElement!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let last: { x:number; y:number } | undefined
    function reset() { last = undefined }
    function drift(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || reduced.matches) return
      const rect = root.getBoundingClientRect()
      const x = event.clientX - rect.left, y = event.clientY - rect.top
      const from = last ?? { x,y }
      const distance = Math.hypot(x-from.x, y-from.y)
      if (last && distance < 4) return
      last = { x,y }
      const steps = Math.min(8, Math.ceil(distance / 6) || 1)
      for (let i = 1; i <= steps; i++) {
        if (root.childElementCount >= 108) root.firstElementChild?.remove()
        const dot = document.createElement('i')
        const size = 1.6 + Math.random()*3
        const dx = (Math.random()-.5)*80, dy = Math.random()*68-54
        dot.style.cssText = 'left:'+(from.x+(x-from.x)*i/steps)+'px;top:'+(from.y+(y-from.y)*i/steps)+'px;width:'+size+'px;height:'+size+'px'
        root.append(dot)
        const animation = dot.animate([
          { transform:'scale(.4)', opacity:.85 },
          { transform:'translate('+dx*.28+'px,'+dy*.28+'px) scale(1)', opacity:1, offset:.18 },
          { transform:'translate('+dx+'px,'+dy+'px) scale(.15)', opacity:0 }
        ], { duration:650+Math.random()*550, easing:'ease-out' })
        animation.onfinish = () => dot.remove()
      }
    }
    hero.addEventListener('pointermove', drift)
    hero.addEventListener('pointerleave', reset)
    return () => {
      hero.removeEventListener('pointermove', drift)
      hero.removeEventListener('pointerleave', reset)
      root.replaceChildren()
    }
  }, [])
  return <div ref={layer} aria-hidden="true" className="forum-dusk" style={{ backgroundImage: 'url(' + import.meta.env.BASE_URL + 'forum-dusk.jpg)' }} />
}

export default function Home() {
  const { user, isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    filteredPosts,
    loading,
    loadingMore,
    searchTerm,
    setSearchTerm,
    activeCategoryId,
    setActiveCategoryId,
    hasMore,
    fetchMorePosts,
    setPosts,
  } = useArticleList(searchParams);
  const { categories } = useCategories();

  const handleLike = async (e: React.MouseEvent, post: Article) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      alert('请先登录以支持作者。');
      navigate('/auth');
      return;
    }

    const nextLiked = !post.liked;
    setPosts((current) => current.map((item) => (
      item.id === post.id
        ? { ...item, liked: nextLiked, likeCount: Math.max(0, item.likeCount + (nextLiked ? 1 : -1)) }
        : item
    )));

    try {
      if (nextLiked) {
        await dataService.likeArticle(post.id);
      } else {
        await dataService.unlikeArticle(post.id);
      }
    } catch (error) {
      setPosts((current) => current.map((item) => (
        item.id === post.id ? { ...item, liked: post.liked, likeCount: post.likeCount } : item
      )));
      alert(getApiErrorMessage(error, '点赞操作失败，请稍后再试。'));
    }
  };

  const [quote, setQuote] = useState({ text: '', author: '' });

  const quotes = [
    { text: "在这个充满噪音的世界，每个人都需要一方安静的角落。", author: "DeepSleep 灵感集" },
    { text: "写作不是为了被看见，而是为了整理那些无处安置的思绪。", author: "DeepSleep 创作者" },
    { text: "保持好奇，让每一个灵感的火花都值得被记录。", author: "DeepSleep 开发者" },
    { text: "深度睡眠带来梦境，深度写作带来清醒。", author: "DeepSleep 哲学" }
  ];

  useEffect(() => {
    setQuote(quotes[Math.floor(Math.random() * quotes.length)]);
  }, []);

  const handleFeelingLucky = () => {
    if (filteredPosts.length > 0) {
      const randomPost = filteredPosts[Math.floor(Math.random() * filteredPosts.length)];
      navigate(`/post/${randomPost.id}`);
    }
  };

  return (
    <div className={window.parent === window ? "space-y-12" : "forum-feed space-y-12"}>
      {/* Hero Section - Redesigned to be more compact and elegant */}
      <section className="text-center space-y-6 py-10 md:py-16 bg-white rounded-[32px] border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.02)] relative overflow-hidden">
        <DuskBackground />

        <div className="space-y-4 relative z-10 px-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50/50 text-[#3B82F6] rounded-full text-[10px] font-bold uppercase tracking-widest">
            <Sparkles size={12} />
            {studentMode ? '学习论坛' : user ? '欢迎回来，记录此时此刻' : '探索灵感的交汇地'}
          </div>
          <TypedTitle />
          <p className="text-gray-400 max-w-lg mx-auto text-base md:text-lg leading-relaxed font-medium">
            {studentMode ? "按分类浏览校内帖子，或搜索感兴趣的主题。" : user
              ? `你好，${user.displayName || '创作者'}。今天准备分享什么样的独特见解？`
              : 'DeepSleep 是一个捕捉瞬间、分享思考并与全球好奇心连接的数字花园。'}
          </p>
        </div>

        {/* Daily Inspiration Widget */}
        <div className="max-w-md mx-auto relative px-6 z-10">
          <figure className="inspiration-glass relative overflow-hidden">
            <blockquote className="inspiration-quote">
              <p>{quote.text}</p>
            </blockquote>
            <figcaption className="inspiration-footer">
              <span>{quote.author}</span>
              <button
                onClick={handleFeelingLucky}
                className="flex items-center gap-1.5"
              >
                随便看看 <ArrowRight size={13} aria-hidden="true" />
              </button>
            </figcaption>
          </figure>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 relative z-10 pt-2">
          {studentMode ? null : user ? (
            <>
              <Link
                to="/create"
                className="px-6 py-3 bg-[#3B82F6] text-white rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2 group"
              >
                开始创作
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/dashboard"
                className="px-6 py-3 bg-white border border-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-50 transition-all"
              >
                前往工作台
              </Link>
              <Link
                to={`/profile/${user.id}`}
                className="px-6 py-3 bg-white border border-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-50 transition-all flex items-center gap-2"
              >
                我的界面
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="px-6 py-3 bg-purple-600 text-white rounded-xl font-bold text-xs shadow-lg shadow-purple-100 hover:bg-purple-700 transition-all flex items-center gap-2 group"
                >
                  进入管理系统
                  <LayoutDashboard size={14} className="group-hover:rotate-12 transition-transform" />
                </Link>
              )}
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="px-6 py-3 bg-gray-900 text-white rounded-xl font-bold text-xs shadow-lg shadow-gray-100 hover:-translate-y-0.5 transition-all flex items-center gap-2 group"
              >
                立即加入
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/auth"
                className="px-6 py-3 bg-white border border-gray-100 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-50 transition-all"
              >
                登录账号
              </Link>
            </>
          )}
        </div>
      </section>

      {/* Search & Filters - Refined for better alignment with redesigned Hero */}
      <div className="flex flex-col md:flex-row gap-4 sticky top-[32px] bg-[#fafafa]/80 backdrop-blur-md py-4 z-40 px-2 transition-all">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#3B82F6] transition-colors" size={18} />
          <input
            type="text"
            placeholder={studentMode ? "搜索文章标题、作者" : "搜索灵感、标签、作者..."}
            className="w-full pl-11 pr-4 py-2.5 bg-white border border-gray-100 rounded-xl shadow-[0_2px_10px_rgb(0,0,0,0.01)] focus:shadow-lg focus:border-blue-100 transition-all outline-none text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
          <button
            onClick={() => setActiveCategoryId(null)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${!activeCategoryId ? 'bg-gray-900 text-white border-gray-900 shadow-md' : 'bg-white text-gray-400 hover:text-gray-600 border-gray-100 hover:border-gray-200'}`}
          >
            全部
          </button>
          {categories.map(cat => (
            <button
              key={cat.categoryId}
              onClick={() => setActiveCategoryId(cat.categoryId)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                activeCategoryId === cat.categoryId
                  ? 'bg-gray-900 text-white border-gray-900 shadow-md'
                  : `bg-white ${CATEGORY_COLORS[cat.name]?.text || 'text-gray-400'} border-gray-100 hover:border-gray-200`
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Posts Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1,2,3,4,5,6].map(i => (
            <div key={i} className="h-64 bg-white rounded-[24px] border border-gray-100 shadow-sm" />
          ))}
        </div>
      ) : (
        <>
          {filteredPosts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredPosts.map((post, index) => (
                <Link
                  key={post.id}
                  to={`/post/${post.id}`}
                  className={`group bento-card flex flex-col relative overflow-hidden transition-all hover:shadow-xl hover:-translate-y-1 ${
                    index === 0 && !searchTerm && !activeCategoryId ? 'md:col-span-2' : ''
                  }`}
                  style={{
                    borderLeft: `4px solid ${
                      getCategoryAccent(post.categoryName)
                    }`
                  }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <span className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                       CATEGORY_COLORS[post.categoryName || '其它']?.bg || 'bg-gray-50'
                    } ${
                       CATEGORY_COLORS[post.categoryName || '其它']?.text || 'text-gray-500'
                    } ${
                       CATEGORY_COLORS[post.categoryName || '其它']?.border || 'border-gray-100'
                    }`}>
                      {post.categoryName || '其它'}
                    </span>
                    <span className="text-[11px] text-gray-400 font-medium">
                      {post.publishedAt ? format(new Date(post.publishedAt), 'yyyy年MM月dd日') : '刚刚'}
                    </span>
                  </div>

                  <h2 className={`font-serif font-bold mb-4 leading-tight group-hover:text-[#3B82F6] transition-colors ${index === 0 && !searchTerm && !activeCategoryId ? 'text-4xl' : 'text-2xl'}`}>
                    {post.title}
                  </h2>

                  <p className="text-gray-500 line-clamp-3 mb-6 text-sm leading-relaxed flex-1">
                    {post.content.replace(/[#*`]/g, '').slice(0, 160)}...
                  </p>

                  <div className="mt-auto pt-6 border-t border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-2 relative z-10" onClick={studentMode ? undefined : (e) => { e.preventDefault(); e.stopPropagation(); navigate(`/profile/${post.authorId}`); }}>
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] flex items-center justify-center text-xs font-bold text-white shadow-sm overflow-hidden">
                        {(post.authorName || 'E')[0]}
                      </div>
                      <span className="text-sm font-semibold text-gray-700 hover:text-[#3B82F6] transition-colors">{post.authorName || '佚名作者'}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      {!studentMode && <button
                        onClick={(event) => handleLike(event, post)}
                        className={`flex items-center gap-1.5 transition-all relative z-10 font-medium ${
                          post.liked ? 'text-red-500' : 'text-gray-400 hover:text-red-400'
                        }`}
                      >
                        <Heart size={16} className={post.liked ? 'fill-red-500' : ''} />
                        <span className="text-[11px]">{post.likeCount || 0}</span>
                      </button>}
                      <ChevronRight className="text-gray-300 group-hover:text-[#3B82F6] group-hover:translate-x-1 transition-all" size={20} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-24 bento-card border-dashed bg-white/50 backdrop-blur-sm">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="text-gray-300" size={32} />
              </div>
              <p className="text-gray-500 font-medium">未找到符合您搜索条件的文章。</p>
              <button
                onClick={() => {setSearchTerm(''); setActiveCategoryId(null); setSearchParams({});}}
                className="mt-4 text-sm font-bold text-[#3B82F6] hover:underline underline-offset-4"
              >
                清除所有过滤条件
              </button>
            </div>
          )}

          {hasMore && !searchTerm && (
            <div className="flex justify-center mt-12 pb-12">
              <button
                onClick={fetchMorePosts}
                disabled={loadingMore}
                className="flex items-center gap-2 px-8 py-3 bg-white border border-gray-100 rounded-2xl text-sm font-bold hover:bg-gray-50 hover:shadow-md transition-all disabled:opacity-50 group"
              >
                {loadingMore ? (
                  <Loader2 className="animate-spin text-[#3B82F6]" size={18} />
                ) : (
                  <span className="group-hover:text-[#3B82F6]">加载更多文章</span>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
