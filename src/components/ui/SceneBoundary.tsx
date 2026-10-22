"use client";
import { Component, useEffect, type ReactNode } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useDisplayStore } from "@/store/useDisplayStore";
function Fallback() {
  useEffect(() => {
    useDisplayStore.setState({ sceneError: "3D unavailable" });
    useLifeMapStore.getState().setViewMode("timeline");
  }, []);
  return (
    <div className="scene-loading">
      星图暂时无法显示，正在返回时间线。 / Returning to timeline.
    </div>
  );
}
export class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Fallback /> : this.props.children;
  }
}
