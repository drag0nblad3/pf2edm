import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface SceneErrorBoundaryProps {
  sceneKey: string;
  onRecoverToHub?: () => void;
  children: ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  constructor(props: SceneErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState {
    return { hasError: true, message: error?.message || 'An unexpected scene error occurred.' };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Prevent scene render errors from bubbling up and wiping the active session
  }

  componentDidUpdate(prevProps: SceneErrorBoundaryProps) {
    if (prevProps.sceneKey !== this.props.sceneKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl bg-[#1A1F2B] border border-[#E26A66]/45 p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#E26A66] font-display font-bold text-base">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Scene Interrupted — Progress Preserved</span>
          </div>
          <p className="text-xs text-[#B4BAC6]">
            {this.state.message} Your session progress and earned flags are safely saved.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-3.5 py-2 rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
            >
              Retry Scene
            </button>
            {this.props.onRecoverToHub && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onRecoverToHub?.();
                }}
                className="px-3.5 py-2 rounded-md bg-white/10 text-[#F3F4F6] text-xs font-semibold cursor-pointer"
              >
                Return to District Hub
              </button>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
