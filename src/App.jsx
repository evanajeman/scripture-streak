import { useEffect, useMemo, useState } from "react";
import { BookOpen, Flame, Home, ChevronLeft, ChevronRight, CheckCircle2, Bookmark, Library } from "lucide-react";
import { collections, chapterCount } from "./data/catalog";
import { getStreak, loadProgress, markRead, savePlace } from "./lib/progress";

export default function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [screen, setScreen] = useState("home");
  const [collectionId, setCollectionId] = useState("book-of-mormon");
  const [book, setBook] = useState("1 Nephi");
  const [chapter, setChapter] = useState(1);
  const [verses, setVerses] = useState([]);
  const [chapterText, setChapterText] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const collection = collections.find(c => c.id === collectionId);
  const count = chapterCount(collectionId, book);
  const streak = getStreak(progress);
  const isKjv = collectionId !== "book-of-mormon";
  const reference = `${book} ${chapter}`;

  useEffect(() => {
    if (!isKjv) { setChapterText([]); setError("The 1920 Book of Mormon text dataset still needs to be connected."); return; }
    let cancelled = false;
    setLoading(true); setError(""); setChapterText([]);
    const query = encodeURIComponent(`${book} ${chapter}`);
    fetch(`https://bible-api.com/${query}?translation=kjv`)
      .then(r => { if (!r.ok) throw new Error("Could not load this chapter."); return r.json(); })
      .then(data => { if (!cancelled) setChapterText(data.verses || []); })
      .catch(e => { if (!cancelled) setError(e.message || "Scripture text could not be loaded."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [collectionId, book, chapter]);

  const selected = useMemo(() => new Set(verses), [verses]);
  const toggleVerse = n => setVerses(old => old.includes(n) ? old.filter(x => x !== n) : [...old, n].sort((a,b)=>a-b));

  function openCollection(id) {
    const c = collections.find(x => x.id === id);
    setCollectionId(id); setBook(c.books[0]); setChapter(1); setVerses([]); setScreen("books"); setNotice("");
  }
  function openBook(name) {
    const saved = progress.places[`${collectionId}|${name}`];
    setBook(name); setChapter(saved?.chapter || 1); setVerses([]); setScreen("reader");
  }
  function saveReading() {
    if (!verses.length) { setNotice("Select at least one verse to save your place."); return; }
    const next = savePlace(collectionId, book, chapter, verses);
    const updated = markRead();
    setProgress(updated); setNotice(`Saved ${verses.length} verse${verses.length === 1 ? "" : "s"}. Today's reading counts!`);
  }
  function changeChapter(next) {
    setChapter(Math.max(1, Math.min(count, next))); setVerses([]); setNotice("");
  }

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setScreen("home")}><span className="brand-mark"><BookOpen size={21}/></span><span>Scripture <b>Streak</b></span></button>
      <div className="streak-pill"><Flame size={18} fill="currentColor"/><b>{streak}</b><span>day streak</span></div>
    </header>

    <main>
      {screen === "home" && <section className="home-screen">
        <div className="welcome"><div className="eyebrow">YOUR DAILY SCRIPTURE HABIT</div><h1>Small readings.<br/><em>Steady growth.</em></h1><p>Make time for scripture, one day at a time.</p>
          <button className="primary large" onClick={() => setScreen("collections")}><BookOpen size={18}/> Start reading <ChevronRight size={18}/></button>
        </div>
        <div className="stats-grid">
          <div className="stat-card"><span className="stat-icon fire"><Flame size={19}/></span><strong>{streak}</strong><span>Current streak</span></div>
          <div className="stat-card"><span className="stat-icon green"><CheckCircle2 size={19}/></span><strong>{progress.days.length}</strong><span>Reading days</span></div>
        </div>
        <div className="section-heading"><div><span className="eyebrow">PICK UP THE WORD</span><h2>Scripture collections</h2></div><button className="text-button" onClick={() => setScreen("collections")}>View all <ChevronRight size={16}/></button></div>
        <div className="collection-grid">{collections.map((c,i)=><button className={`collection-card c${i}`} key={c.id} onClick={() => openCollection(c.id)}><span className="collection-icon"><Library size={22}/></span><span><b>{c.name}</b><small>{c.books.length} books</small></span><ChevronRight size={18}/></button>)}</div>
      </section>}

      {screen === "collections" && <section className="content-screen"><button className="back-link" onClick={() => setScreen("home")}><ChevronLeft size={17}/> Home</button><div className="eyebrow">LIBRARY</div><h1>Choose a collection</h1><p className="muted">Select a book to find your chapter.</p><div className="collection-grid">{collections.map((c,i)=><button className={`collection-card c${i}`} key={c.id} onClick={() => openCollection(c.id)}><span className="collection-icon"><Library size={22}/></span><span><b>{c.name}</b><small>{c.books.length} books</small></span><ChevronRight size={18}/></button>)}</div></section>}

      {screen === "books" && <section className="content-screen"><button className="back-link" onClick={() => setScreen("collections")}><ChevronLeft size={17}/> Collections</button><div className="eyebrow">{collection.name.toUpperCase()}</div><h1>Choose a book</h1><div className="book-list">{collection.books.map(name=><button key={name} className="book-row" onClick={() => openBook(name)}><span>{name}</span><ChevronRight size={18}/></button>)}</div></section>}

      {screen === "reader" && <section className="reader-screen">
        <button className="back-link" onClick={() => setScreen("books")}><ChevronLeft size={17}/>{collection.name} books</button>
        <div className="reader-heading"><div><div className="eyebrow">SCRIPTURE READER</div><h1>{reference}</h1><p className="muted">{collection.name} · {isKjv ? "King James Version" : "1920 edition"}</p></div><span className="chapter-count">Chapter {chapter} of {count}</span></div>
        <div className="reading-card">
          <div className="reading-instructions"><Bookmark size={17}/><span>Tap verses to select what you read. Select any number in this chapter.</span></div>
          {loading && <div className="loading">Loading chapter…</div>}
          {error && <div className="empty-state"><BookOpen size={25}/><b>Text not connected yet</b><p>{error}</p>{!isKjv && <p className="small-note">The Book of Mormon catalog is ready; its public-domain 1920 verse dataset is the next content integration.</p>}</div>}
          {!loading && chapterText.map(v=><button key={v.verse} className={`verse-row ${selected.has(v.verse) ? "selected" : ""}`} onClick={() => toggleVerse(v.verse)}><span className="verse-number">{v.verse}</span><span>{v.text.trim()}</span>{selected.has(v.verse) && <CheckCircle2 className="verse-check" size={18}/>}</button>)}
          {!loading && chapterText.length > 0 && <div className="reader-footer"><span>{verses.length} verse{verses.length===1?"":"s"} selected</span><button className="primary" onClick={saveReading}>Save my place <CheckCircle2 size={17}/></button></div>}
          {notice && <div className="notice">{notice}</div>}
        </div>
        <div className="chapter-nav"><button className="secondary" disabled={chapter===1} onClick={() => changeChapter(chapter-1)}><ChevronLeft size={17}/> Previous</button><button className="secondary" disabled={chapter===count} onClick={() => changeChapter(chapter+1)}>Next chapter <ChevronRight size={17}/></button></div>
      </section>}
    </main>
    <footer><span>Scripture Streak</span><span>Read · Reflect · Repeat</span></footer>
  </div>;
}
