import React from 'react';
import Header from './Header';

const titles = {
  match_score: 'Job match',
  polish_experience: 'Resume edits',
  custom_intro: 'Personal pitch',
  question_prediction: 'Interview practice',
};

function Section({ title, children }) {
  return (
    <section className="mt-5 rounded-2xl bg-card p-6 shadow-sm">
      <h2 className="mb-3 text-lg font-bold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

function Points({ title, items }) {
  if (!items.length) return null;
  return <Section title={title}>
    <ul className="list-disc pl-5 space-y-2">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
  </Section>;
}

function Analysis({ action, data }) {
  switch (action) {
    case 'match_score':
      return <>
        <Section title={`Estimated match · ${data.score}/100`}>{data.overall_comment}</Section>
        <Points title="Where you match" items={data.matched_points} />
        <Points title="Gaps to address" items={data.gaps} />
        <Points title="Next steps" items={data.suggestions} />
      </>;
    case 'polish_experience':
      return <>
        <Section title="Overview">{data.summary}</Section>
        {data.items.map((item, i) => <Section title={item.section} key={i}>
          <p><strong>Original </strong>{item.original}</p>
          <p className="my-4 rounded-lg bg-amber-100 p-4"><strong>Suggested edit </strong>{item.optimized}</p>
          <p>{item.reason}</p>
        </Section>)}
      </>;
    case 'custom_intro':
      return <>
        <Section title="Opening">{data.opening}</Section>
        <Points title="Highlights" items={data.highlights} />
        <Section title="Full pitch">{data.full_script}</Section>
      </>;
    case 'question_prediction':
      return <>
        <Section title="What to prepare">{data.summary}</Section>
        {data.questions.map((q, i) => <Section key={i} title={q.question}>{q.answer}</Section>)}
      </>;
  }
}

export default function ResultPage({ selectedAction, result, error, onBack }) {
  return <>
    <Header />
    <main className="mx-auto max-w-3xl px-6 pb-20 leading-relaxed whitespace-pre-line break-words">
      <button className="my-6 underline cursor-pointer" onClick={onBack}>← Back to inputs</button>
      <h1 className="text-3xl font-bold">{titles[selectedAction]}</h1>
      {error ? <Section title={error.title}><p role="alert">{error.hint}</p></Section>
        : <Analysis action={selectedAction} data={result} />}
    </main>
  </>;
}
