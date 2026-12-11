import { useEffect, useMemo, useState } from "react";
import { BookOpen, Flame, ChevronLeft, ChevronRight, CheckCircle2, Bookmark, Library, RotateCcw, Sparkles, UserRound, Users } from "lucide-react";
import AccountPanel from "./components/AccountPanel";
import { supabase } from "./lib/supabase";
import { collections, chapterCount } from "./data/catalog";
import { getStreak, loadProgress, markRead, savePlace } from "./lib/progress";

const BOM_DATA = "https://raw.githubusercontent.com/jonnyjackson26/bom-editions/main/public/data/en/1920";
const slug = name => name.toLowerCase().replaceAll(" ", "-");

export default function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [session, setSession] = useState(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [screen, setScreen] = useState("home");
  const [collectionId, setCollectionId] = useState("book-of-mormon");
  const [book, setBook] = useState("1 Nephi");
  const [chapter, setChapter] = useState(1);
  const [chunkStart, setChunkStart] = useState(1);
  const [verses, setVerses] = useState([]);
  const [chapterText, setChapterText] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [quiz, setQuiz] = useState([]);
  const [answers, setAnswers] = useState({});
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState("");
  const [quizComplete, setQuizComplete] = useState(false);
  const [quizPassed, setQuizPassed] = useState(false);
  const [savedSelection, setSavedSelection] = useState([]);

  useEffect(() => {
    if (!supabase) { setCloudReady(false); return; }
    let active = true;
    supabase.auth.getSession().then(async ({data}) => {
      if (!active) return;
      const current = data.session;
      setSession(current);
      if (current?.user) {
        const {data:row} = await supabase.from("reading_progress").select("progress").eq("user_id",current.user.id).maybeSingle();
        if (!active) return;
        if (row?.progress) {
          localStorage.setItem("scripture-streak-progress-v1", JSON.stringify(row.progress));
          setProgress(row.progress);
        } else {
          await supabase.from("reading_progress").upsert({user_id:current.user.id,progress:loadProgress()});
        }
        setCloudReady(true);
      } else setCloudReady(false);
    });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => {
      setSession(next);
      if (!next) setCloudReady(false);
    });
    return () => { active=false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user || !cloudReady) return;
    supabase.from("reading_progress").upsert({
      user_id:session.user.id,
      progress,
      updated_at:new Date().toISOString()
    }).then(({error}) => { if (error) console.error("Cloud progress sync failed:",error.message); });
  }, [progress,session?.user?.id,cloudReady]);

  useEffect(() => {
    if (!supabase || !session?.user) { setCloudReady(false); return; }
    let active = true;
    (async () => {
      const {data:row,error} = await supabase.from("reading_progress").select("progress").eq("user_id",session.user.id).maybeSingle();
      if (!active) return;
      if (error) { console.error("Could not load cloud progress:",error.message); setCloudReady(true); return; }
      if (row?.progress) {
        localStorage.setItem("scripture-streak-progress-v1",JSON.stringify(row.progress));
        setProgress(row.progress);
      } else { await supabase.from("reading_progress").upsert({user_id:session.user.id,progress:loadProgress()}); }
      if (active) setCloudReady(true);
    })();
    return () => { active=false; };
  }, [session?.user?.id]);
  const collection = collections.find(c => c.id === collectionId);
  const count = chapterCount(collectionId, book);
  const streak = getStreak(progress);
  const isKjv = collectionId !== "book-of-mormon";
  const reference = `${book} ${chapter}`;
  const visibleVerses = useMemo(() => chapterText.filter(v => v.verse >= chunkStart && v.verse < chunkStart + 4), [chapterText, chunkStart]);
  const selected = useMemo(() => new Set(verses), [verses]);
  const questionCount = quiz.length;
  const answeredCount = Object.keys(answers).length;
  const score = quiz.filter((q, i) => answers[i] === q.correctIndex).length;
  const allAnswered = questionCount > 0 && answeredCount === questionCount;
  const nextStart = chunkStart + 4;
  const hasNextChunk = chapterText.some(v => v.verse >= nextStart);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(""); setChapterText([]); setChunkStart(1);
    const url = isKjv
      ? `https://bible-api.com/${encodeURIComponent(reference)}?translation=kjv`
      : `${BOM_DATA}/${slug(book)}/${chapter}.json`;
    fetch(url).then(r => { if (!r.ok) throw new Error("Could not load this chapter. Check your connection and try again."); return r.json(); })
      .then(data => {
        if (!cancelled) {
          setChapterText(data.verses || []);
          const saved = progress.places[`${collectionId}|${book}`];
          if (saved?.chapter === chapter && saved?.verses?.length) {
            const first = Math.min(...saved.verses);
            setChunkStart(Math.floor((first - 1) / 4) * 4 + 1);
          }
        }
      })
      .catch(e => { if (!cancelled) setError(e.message || "Scripture text could not be loaded."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [collectionId, book, chapter]);

  function clearQuiz() {
    setQuiz([]); setAnswers({}); setQuizComplete(false); setQuizPassed(false);
    setQuizError(""); setSavedSelection([]); setQuizLoading(false);
  }
  function openCollection(id) {
    const c = collections.find(x => x.id === id);
    setCollectionId(id); setBook(c.books[0]); setChapter(1); setChunkStart(1);
    setVerses([]); clearQuiz(); setScreen("books"); setNotice("");
  }
  function openBook(name) {
    const saved = progress.places[`${collectionId}|${name}`];
    setBook(name); setChapter(saved?.chapter || 1);
    setChunkStart(saved?.verses?.length ? Math.floor((Math.min(...saved.verses)-1)/4)*4+1 : 1);
    setVerses([]); clearQuiz(); setScreen("reader");
  }
  function toggleVerse(n) {
    setVerses(old => old.includes(n) ? old.filter(x => x !== n) : old.length >= 4 ? old : [...old, n].sort((a,b)=>a-b));
    setNotice("");
  }
  async function startQuiz() {
    if (!verses.length) { setNotice("Select at least one verse first."); return; }
    const chosen = chapterText.filter(v => verses.includes(v.verse));
    setSavedSelection(verses);
    setQuizLoading(true); setQuizError(""); setQuiz([]); setAnswers({}); setQuizComplete(false); setQuizPassed(false);
    try {
      if (!session?.access_token) throw new Error("Sign in to generate a meaning quiz. Your selected verses are still available when you return.");
      const response = await fetch("/api/quiz", {
        method:"POST",
        headers:{"Content-Type":"application/json","Authorization":`Bearer ${session.access_token}`},
        body:JSON.stringify({ reference, collection:collection.name, verses:chosen })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Quiz generation failed.");
      if (!Array.isArray(data.questions) || data.questions.length !== chosen.length) throw new Error("The quiz response was incomplete. Try again.");
      setQuiz(data.questions); setScreen("quiz");
    } catch (e) { setQuizError(e.message || "Could not create the quiz."); }
    finally { setQuizLoading(false); }
  }
  function chooseAnswer(index, option) {
    if (answers[index] !== undefined || quizComplete) return;
    const updated = {...answers, [index]:option};
    setAnswers(updated);
    if (Object.keys(updated).length === quiz.length) {
      const correct = quiz.every((q,i) => updated[i] === q.correctIndex);
      setQuizComplete(true); setQuizPassed(correct);
      if (correct) {
        savePlace(collectionId, book, chapter, savedSelection);
        setProgress(markRead());
        setNotice("Reading saved. Your streak has been updated.");
      }
    }
  }
  function retryMissed() {
    const missed = quiz.map((q,i)=>({q,oldIndex:i})).filter(({q,oldIndex})=>answers[oldIndex] !== q.correctIndex);
    setQuiz(missed.map(x=>x.q)); setAnswers({}); setQuizComplete(false); setQuizPassed(false);
  }
  function nextReading() {
    clearQuiz(); setVerses([]); setNotice("");
    if (hasNextChunk) { setChunkStart(nextStart); setScreen("reader"); return; }
    if (chapter < count) { setChapter(chapter+1); setChunkStart(1); setScreen("reader"); return; }
    const bookIndex = collection.books.indexOf(book);
    if (bookIndex < collection.books.length - 1) {
      setBook(collection.books[bookIndex+1]); setChapter(1); setChunkStart(1); setScreen("reader"); return;
    }
    setScreen("books"); setNotice(`You finished ${book}! Choose another book to keep reading.`);
  }
  function changeChapter(next) {
    setChapter(Math.max(1, Math.min(count, next))); setChunkStart(1);
    setVerses([]); clearQuiz(); setNotice("");
  }
  function backToReader() { clearQuiz(); setScreen("reader"); }

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => {clearQuiz();setScreen("home");}}><span className="brand-mark"><BookOpen size={21}/></span><span>Scripture <b>Streak</b></span></button>
      <div className="top-actions"><div className="streak-pill"><Flame size={18} fill="currentColor"/><b>{streak}</b><span>day streak</span></div><button className="top-action" onClick={() => setScreen("account")}><Users size={16}/> Friends</button><button className="top-action" onClick={() => setScreen("account")}><UserRound size={16}/> {session ? "Account" : "Sign in"}</button></div>
    </header>
    <main>
      {screen === "account" && <AccountPanel onClose={() => setScreen("home")} onSession={next => { setSession(next); if (!next) setCloudReady(false); else setCloudReady(false); }} />}
      {screen === "home" && <section className="home-screen">
        <div className="welcome"><div className="eyebrow">YOUR DAILY SCRIPTURE HABIT</div><h1>Small readings.<br/><em>Steady growth.</em></h1><p>Make time for scripture, one day at a time.</p><button className="primary large" onClick={() => setScreen("collections")}><BookOpen size={18}/> Start reading <ChevronRight size={18}/></button></div>
        <div className="stats-grid">
          <div className="stat-card"><span className="stat-icon fire"><Flame size={19}/></span><strong>{streak}</strong><span>Current streak</span></div>
          <div className="stat-card"><span className="stat-icon green"><CheckCircle2 size={19}/></span><strong>{progress.days.length}</strong><span>Reading days</span></div>
        </div>
        <div className="section-heading"><div><span className="eyebrow">PICK UP THE WORD</span><h2>Scripture collections</h2></div><button className="text-button" onClick={() => setScreen("collections")}>View all <ChevronRight size={16}/></button></div>
        <div className="collection-grid">{collections.map((c,i)=><button className={`collection-card c${i}`} key={c.id} onClick={() => openCollection(c.id)}><span className="collection-icon"><Library size={22}/></span><span><b>{c.name}</b><small>{c.books.length} books</small></span><ChevronRight size={18}/></button>)}</div>
      </section>}
      {screen === "collections" && <section className="content-screen"><button className="back-link" onClick={() => setScreen("home")}><ChevronLeft size={17}/> Home</button><div className="eyebrow">LIBRARY</div><h1>Choose a collection</h1><p className="muted">Select a book to find your chapter.</p><div className="collection-grid">{collections.map((c,i)=><button className={`collection-card c${i}`} key={c.id} onClick={() => openCollection(c.id)}><span className="collection-icon"><Library size={22}/></span><span><b>{c.name}</b><small>{c.books.length} books</small></span><ChevronRight size={18}/></button>)}</div></section>}
      {screen === "books" && <section className="content-screen"><button className="back-link" onClick={() => setScreen("collections")}><ChevronLeft size={17}/> Collections</button><div className="eyebrow">{collection.name.toUpperCase()}</div><h1>Choose a book</h1>{notice && <div className="notice">{notice}</div>}<div className="book-list">{collection.books.map(name=><button key={name} className="book-row" onClick={() => openBook(name)}><span>{name}</span><ChevronRight size={18}/></button>)}</div></section>}
      {screen === "reader" && <section className="reader-screen">
        <button className="back-link" onClick={() => setScreen("books")}><ChevronLeft size={17}/>{collection.name} books</button>
        <div className="reader-heading"><div><div className="eyebrow">SCRIPTURE READER</div><h1>{reference}</h1><p className="muted">{collection.name} · {isKjv ? "King James Version" : "1920 edition"}</p></div><span className="chapter-count">Verses {chunkStart}–{chunkStart+3}</span></div>
        <div className="reading-card">
          <div className="reading-instructions"><Bookmark size={17}/><span>Select up to four verses in this section, then complete a short meaning quiz.</span></div>
          {loading && <div className="loading">Loading chapter…</div>}
          {error && <div className="empty-state"><BookOpen size={25}/><b>Scripture text unavailable</b><p>{error}</p></div>}
          {!loading && !error && visibleVerses.map(v=><button key={v.verse} className={`verse-row ${selected.has(v.verse) ? "selected" : ""}`} onClick={() => toggleVerse(v.verse)}><span className="verse-number">{v.verse}</span><span>{v.text.trim()}</span>{selected.has(v.verse) && <CheckCircle2 className="verse-check" size={18}/>}</button>)}
          {!loading && !error && chapterText.length > 0 && <div className="reader-footer"><span>{verses.length}/4 selected</span><button className="primary" onClick={startQuiz} disabled={!verses.length || quizLoading}>{quizLoading ? "Making quiz…" : <>Save my place & quiz <Sparkles size={16}/></>}</button></div>}
          {quizError && <div className="error-notice">{quizError}<p>Quiz generation needs an OpenAI API key configured on the server. See README setup instructions.</p></div>}
          {notice && <div className="notice">{notice}</div>}
        </div>
        <div className="chunk-nav"><button className="secondary" disabled={chunkStart===1} onClick={() => {setChunkStart(Math.max(1,chunkStart-4));setVerses([]);}}><ChevronLeft size={17}/> Previous section</button><button className="secondary" disabled={!hasNextChunk} onClick={() => {setChunkStart(nextStart);setVerses([]);}}>Next section <ChevronRight size={17}/></button></div>
        <div className="chapter-nav"><button className="secondary" disabled={chapter===1} onClick={() => changeChapter(chapter-1)}><ChevronLeft size={17}/> Previous chapter</button><button className="secondary" disabled={chapter===count} onClick={() => changeChapter(chapter+1)}>Next chapter <ChevronRight size={17}/></button></div>
      </section>}
      {screen === "quiz" && <section className="quiz-screen">
        <button className="back-link" onClick={backToReader}><ChevronLeft size={17}/> Back to reading</button>
        <div className="eyebrow">CHECK YOUR UNDERSTANDING</div><h1>Meaning quiz</h1><p className="muted">{reference} · {answeredCount} of {questionCount} answered</p>
        <div className="quiz-progress"><span style={{width:`${questionCount ? answeredCount/questionCount*100 : 0}%`}}/></div>
        {quiz.map((q,i)=><article className="question-card" key={i}>
          <div className="question-top"><span>QUESTION {i+1} OF {questionCount}</span><span>{q.verseReference || `${reference}:${savedSelection[i] || ""}`}</span></div>
          <h2>{q.question}</h2>
          <div className="answer-list">{q.options.map((option,j)=>{
            const chosen = answers[i] === j;
            const cls = quizComplete && j === q.correctIndex ? "correct" : quizComplete && chosen ? "incorrect" : chosen ? "chosen" : "";
            return <button key={j} className={`answer-option ${cls}`} disabled={answers[i] !== undefined || quizComplete} onClick={() => chooseAnswer(i,j)}><span className="answer-letter">{String.fromCharCode(65+j)}</span><span>{option}</span>{quizComplete && j===q.correctIndex && <CheckCircle2 size={17}/>}</button>;
          })}</div>
          {quizComplete && <div className="explanation"><b>{answers[i] === q.correctIndex ? "Correct" : "Not quite"}</b><p>{q.explanation}</p>{answers[i] !== q.correctIndex && <p className="correct-answer">Correct answer: {q.options[q.correctIndex]}</p>}</div>}
        </article>)}
        {quizComplete && <div className={`quiz-result ${quizPassed ? "passed" : "retry"}`}>
          <strong>{score}/{questionCount} correct</strong>
          <p>{quizPassed ? "Excellent. Your reading has been saved and your streak updated." : "Review the explanations, then retry the missed questions."}</p>
          {quizPassed ? <button className="primary" onClick={nextReading}>Continue reading <ChevronRight size={17}/></button> : <button className="primary" onClick={retryMissed}><RotateCcw size={16}/> Retry missed questions</button>}
        </div>}
      </section>}
    </main>
    <footer><span>Scripture Streak</span><span>Read · Reflect · Repeat</span></footer>
  </div>;
}
