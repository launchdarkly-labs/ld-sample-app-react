// ToggleWear Mini: starting the app.
//
// What to look for in this file:
//   1. Reading the client-side ID          -> clientSideId
//   2. Starting the SDK with a context     -> createLDReactProvider()
//      (and asking for evaluation reasons)
//   3. Giving every component the client   -> <LDProvider>
//
// The store itself is in App.jsx. buildContext() is in data.js.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createLDReactProvider } from '@launchdarkly/react-sdk';
import App from './App.jsx';
import { SHOPPERS, buildContext } from './data.js';
import './styles.css';

// The client-side ID comes from the .env file. Vite only gives the browser
// the values whose names start with VITE_. The client-side ID is not a
// secret, so it is safe to send to browsers.
const clientSideId = import.meta.env.VITE_LD_CLIENT_KEY;

const root = createRoot(document.getElementById('root'));

if (!clientSideId) {
    const message = 'VITE_LD_CLIENT_KEY is not set. Add it to the .env file, or set it as an environment variable.';
    console.error(message);
    root.render(<p style={{ padding: 24 }}>{message}</p>);
} else {
    // Start the SDK. It opens a streaming connection to LaunchDarkly, and
    // waits up to 5 seconds for the first set of flag values. The first
    // shopper (Guest) is the context it starts with.
    //
    // withReasons asks LaunchDarkly to also send the reason for each flag
    // value. The SDK leaves reasons out unless you ask.
    const LDProvider = createLDReactProvider(clientSideId, buildContext(SHOPPERS[0]), {
        ldOptions: { withReasons: true },
        startOptions: { timeout: 5 },
    });

    // Every component inside <LDProvider> can use the LaunchDarkly hooks.
    root.render(
        <StrictMode>
            <LDProvider>
                <App />
            </LDProvider>
        </StrictMode>,
    );
}
