import { Component, ErrorInfo, ReactNode } from 'react';
import { Box, Button, Typography } from '@mui/material';

// Without an error boundary, React 18 unmounts the whole tree when a single
// component throws during render, and the user sees a blank white page with
// the cause only in the browser console. This catches the error, shows it,
// and keeps everything outside the boundary (e.g. the sidebar) usable.
//
// Only errors thrown while rendering are caught. Errors in event handlers,
// timers and promises do not reach a boundary.

type Props = {
    children: ReactNode;
    // When this value changes (e.g. the route), the error is cleared and the
    // children are rendered again, so navigating away from a broken page works.
    resetKey?: unknown;
    // 'page': inside the layout, below the sidebar. 'app': fills the screen.
    variant?: 'page' | 'app';
};

type State = {
    error: Error | null;
};

export default class ErrorBoundary extends Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Dashboard render error:', error, info.componentStack);
    }

    componentDidUpdate(prevProps: Props) {
        if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
            this.setState({ error: null });
        }
    }

    private retry = () => {
        this.setState({ error: null });
    };

    render() {
        const { error } = this.state;
        if (!error) {
            return this.props.children;
        }
        const app = this.props.variant === 'app';
        return (
            <Box
                role="alert"
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: app ? '100vh' : '100%',
                    p: 2,
                    bgcolor: app ? '#F0F2F5' : 'transparent',
                }}
            >
                <Box sx={{ maxWidth: 560, width: '100%', bgcolor: 'white', border: '1px solid #DDD', borderRadius: 2, p: 3 }}>
                    <Typography variant="h6" fontWeight={600} gutterBottom>
                        {app ? 'The dashboard could not be displayed' : 'This page could not be displayed'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                        An unexpected error occurred. Try again, or reload the page. If it keeps
                        happening, please report the message below.
                    </Typography>
                    <Box
                        component="pre"
                        sx={{
                            fontSize: 12,
                            bgcolor: '#F5F5F5',
                            p: 1.5,
                            borderRadius: 1,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            maxHeight: 160,
                            overflow: 'auto',
                        }}
                    >
                        {error.name}: {error.message}
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                        <Button variant="contained" onClick={this.retry}>Try again</Button>
                        <Button variant="outlined" onClick={() => window.location.reload()}>Reload page</Button>
                    </Box>
                </Box>
            </Box>
        );
    }
}
