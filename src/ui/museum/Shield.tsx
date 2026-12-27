import { Component, type ComponentChildren } from 'preact';

/** A picture that breaks takes only itself away. The label under it says the same in words. */
export class Shield extends Component<{ children: ComponentChildren }> {
  override state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  override render() {
    return this.state.isBroken ? null : this.props.children;
  }
}
