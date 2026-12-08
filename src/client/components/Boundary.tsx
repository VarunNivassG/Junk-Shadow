import { Component, type ReactNode } from 'react';

export class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.error('Render failed', error);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="center-screen">
        <h1>Something toppled over</h1>
        <p>Your saved results are safe.</p>
        <button className="btn primary" onClick={() => this.setState({ failed: false })}>Tidy up and retry</button>
      </main>
    );
  }
}
