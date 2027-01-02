import React from 'react';

interface Props {
  /** 안쪽을 그리지 못했을 때 대신 보여 줄 것 */
  instead: React.ReactNode;
  children: React.ReactNode;
}

/** 안쪽에서 오류가 나도 화면 전체가 사라지지 않게 한다. */
export class Fallback extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('화면 일부를 그리지 못했습니다.', error);
  }

  render() {
    return this.state.failed ? this.props.instead : this.props.children;
  }
}
