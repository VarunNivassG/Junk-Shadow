export const STEPS = [
  { title: 'Move the junk', text: 'Drag a scrap on the workbench. Its shadow lands on the wall.' },
  { title: 'Resize it', text: 'Hold + or −, pinch, or drag a corner: closer to the lamp means a bigger shadow.' },
  { title: 'Spin, turn, tip', text: 'The round handle spins it. The arrow handles turn and tip it in 3D (switch them off in Options).' },
  { title: 'Match the reference', text: 'Make the wall shadow look like the reference shape.' },
] as const;

export const Coach = ({ step, onNext, onSkip }: { step: number; onNext(): void; onSkip(): void }) => {
  const s = STEPS[step];
  if (!s) return null;
  const last = step === STEPS.length - 1;
  return (
    <aside className="coach" role="status">
      <div><strong>{s.title}</strong><span>{s.text}</span></div>
      <button className="btn small primary" onClick={onNext}>{last ? 'Got it' : 'Next'}</button>
      {!last && <button className="btn small ghost" onClick={onSkip}>Skip</button>}
    </aside>
  );
};
