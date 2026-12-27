import { Component, type ComponentChildren } from 'preact';

/** A picture that breaks takes only itself away. The page then says the same in words. */
export class Shield extends Component<{ onBreak: () => void; children: ComponentChildren }> {
  override state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  override componentDidCatch() {
    this.props.onBreak();
  }

  override render() {
    return this.state.isBroken ? null : this.props.children;
  }
}
