"use client"

import * as React from "react"

/**
 * The map needs WebGL. Where the phone or browser has none, it throws while rendering; without this the whole
 * screen went down with it. Now only the map is replaced, the list next to it stays.
 */
export class MapGuard extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
