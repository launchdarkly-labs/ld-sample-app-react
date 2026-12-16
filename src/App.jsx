// ToggleWear Mini: the store.
//
// What to look for in this file:
//   1. Reading flag values with hooks      -> Announcement, App
//   2. Switching to a different context    -> switchShopper()
//   3. Listening for flag changes          -> the useEffect() in App
//   4. Finding out why a flag has its value -> FlagTable, describeReason()
//   5. Sending a custom event              -> addToCart()
//
// The SDK is started in main.jsx. The shoppers, the products and
// buildContext() are in data.js.

import { useEffect, useRef, useState } from 'react';
import {
    useBoolVariation,
    useBoolVariationDetail,
    useInitializationStatus,
    useLDClient,
    useStringVariation,
    useStringVariationDetail,
} from '@launchdarkly/react-sdk';
import { ANNOUNCEMENTS, PRODUCTS, SHOPPERS, buildContext } from './data.js';

export default function App() {
    const [shopper, setShopper] = useState(SHOPPERS[0]);
    const [switching, setSwitching] = useState(false);
    const [changeLog, setChangeLog] = useState([]);
    const [eventLog, setEventLog] = useState([]);
    const select = useRef(null);

    // The LaunchDarkly client, for the things that hooks do not cover.
    const ldClient = useLDClient();

    // --- Flag: earlyAccessDrop (boolean) -----------------------------------
    // A flag hook reads the value for the current context. The second
    // argument is the fallback value, used when the flag does not exist or
    // LaunchDarkly cannot be reached.
    //
    // There is no change listener here. When someone changes the flag in
    // LaunchDarkly, the hook gives React the new value and this component
    // is drawn again. No page reload is needed.
    const earlyAccessDrop = useBoolVariation('earlyAccessDrop', false);

    // --- Flag: memberPricing (boolean) --------------------------------------
    const memberPricing = useBoolVariation('memberPricing', false);

    // Members pay 15% less.
    const products = PRODUCTS.map((product) => ({
        ...product,
        memberPrice: memberPricing ? Math.round(product.price * 0.85) : null,
    }));

    // Say so in the console if the SDK could not get its first flag values.
    // The page still works, and the flag hooks return their fallback values.
    const initialization = useInitializationStatus();
    useEffect(() => {
        if (initialization.status === 'failed' || initialization.status === 'timeout') {
            console.error('LaunchDarkly did not initialize. Using fallback values.', initialization.error);
        }
    }, [initialization.status]);

    // Listen for flag changes. Hooks are enough to keep the page up to
    // date, so this listener is only here to fill the log. It runs when
    // someone changes a flag in LaunchDarkly and the change affects the
    // current context, and also when you switch shoppers.
    const lastValues = useRef({});
    useEffect(() => {
        // Remember the values we start with, to compare later ones against.
        lastValues.current = ldClient.allFlags();

        // `changedKeys` is the list of flag keys that have new data.
        function logChanges(context, changedKeys) {
            const values = ldClient.allFlags();
            const time = new Date().toLocaleTimeString();
            const lines = [];
            for (const key of changedKeys) {
                // The first value of a flag is not a change. A flag's settings
                // can also change without changing the value we get.
                const previous = lastValues.current[key];
                if (previous !== undefined && values[key] !== previous) {
                    lines.push(`${time}  ${key}: ${previous} → ${values[key]}`);
                }
            }
            lastValues.current = values;
            if (lines.length > 0) {
                setChangeLog((log) => [...lines, ...log]);
            }
        }

        ldClient.on('change', logChanges);
        return () => ldClient.off('change', logChanges);
    }, [ldClient]);

    // Tell LaunchDarkly we are now a different shopper. The SDK fetches the
    // flag values for the new context, and the hooks draw the page again.
    async function switchShopper(newShopper) {
        setShopper(newShopper);

        // Lock the menu until this switch finishes. Two switches at the same
        // time could finish in the wrong order and show the wrong shopper.
        setSwitching(true);

        // If LaunchDarkly cannot be reached, identify() does not complete.
        // The flags then use their fallback values.
        const result = await ldClient.identify(buildContext(newShopper));
        if (result.status !== 'completed') {
            console.error('LaunchDarkly could not switch shoppers. Using fallback values.', result.error || result.status);
        }

        setSwitching(false);
    }

    // --- Custom event: add-to-cart ------------------------------------------
    // track() sends a custom event to LaunchDarkly for the current context.
    // The first argument is the event key. The second is any data you want
    // to send with the event.
    function addToCart(product) {
        ldClient.track('add-to-cart', { product: product.name });

        const line = `${new Date().toLocaleTimeString()}  add-to-cart: ${product.name}`;
        setEventLog((log) => [line, ...log]);
    }

    // A locked menu loses the keyboard focus, so give it back afterwards.
    const hasSwitched = useRef(false);
    useEffect(() => {
        if (switching) {
            hasSwitched.current = true;
        } else if (hasSwitched.current) {
            select.current.focus();
        }
    }, [switching]);

    return (
        <>
            <Announcement />

            <header className="nav">
                <a className="brand" href="/">
                    <img src="/img/logo.svg" alt="" width="22" height="22" />
                    ToggleWear
                </a>
                <label className="shop-as">
                    Shop as
                    <select
                        id="shopper-select"
                        ref={select}
                        value={shopper.key}
                        disabled={switching}
                        onChange={(event) => switchShopper(SHOPPERS.find((each) => each.key === event.target.value))}
                    >
                        {SHOPPERS.map((each) => (
                            <option key={each.key} value={each.key}>{each.name}</option>
                        ))}
                    </select>
                </label>
            </header>

            <main>
                <section className="hero">
                    <div className="hero-text">
                        <p className="eyebrow">LaunchDarkly swag</p>
                        <h1>Official swag for all Control Freaks.</h1>
                        <a className="button" href="#best-sellers">Shop swag</a>
                    </div>
                    <img className="hero-image" src="/img/hero.webp" alt="A person wearing a black ToggleWear hoodie" />
                </section>

                {/* Flag: earlyAccessDrop. The section is only drawn when it is true. */}
                {earlyAccessDrop && (
                    <section id="early-access" className="panel panel-lime">
                        <p className="eyebrow">Early access</p>
                        <h2>The new drop, before everyone else.</h2>
                        <div id="early-access-grid" className="grid">
                            {products.filter((product) => product.earlyAccess).map((product) => (
                                <ProductCard key={product.name} product={product} addToCart={addToCart} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Flag: memberPricing. It decides whether products have a member price. */}
                <section id="best-sellers" className="panel">
                    <h2>Best sellers</h2>
                    <div id="best-sellers-grid" className="grid">
                        {products.map((product) => (
                            <ProductCard key={product.name} product={product} addToCart={addToCart} />
                        ))}
                    </div>
                </section>

                <section className="panel panel-dark">
                    <p className="eyebrow">Under the hood</p>
                    <h2>What LaunchDarkly sees</h2>
                    <div className="hood">
                        <div>
                            <h3>Context</h3>
                            <pre id="context-view">{JSON.stringify(ldClient.getContext(), null, 2)}</pre>
                        </div>
                        <div>
                            <h3>Flags</h3>
                            <FlagTable />
                        </div>
                        <div>
                            <h3>Change listener log</h3>
                            <ul id="change-log">
                                {changeLog.map((line, index) => (
                                    <li key={changeLog.length - index}>{line}</li>
                                ))}
                                <li className="muted">Change a flag in LaunchDarkly, or switch shoppers, and the changes show up here.</li>
                            </ul>
                            <h3>Custom event log</h3>
                            <ul id="event-log">
                                {eventLog.map((line, index) => (
                                    <li key={eventLog.length - index}>{line}</li>
                                ))}
                                <li className="muted">Add something to your cart, and the event sent to LaunchDarkly shows up here.</li>
                            </ul>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="footer">
                ToggleWear Mini is a LaunchDarkly sample app. Nothing here is really for sale.
            </footer>
        </>
    );
}

// --- Flag: announcementOffer (string) ---------------------------------------

function Announcement() {
    const offer = useStringVariation('announcementOffer', 'free-shipping');

    const announcement = ANNOUNCEMENTS[offer] || ANNOUNCEMENTS['free-shipping'];
    const style = {
        background: announcement.color,
        color: offer === 'member-message' ? '#FFFFFF' : '#191919',
    };
    return <div id="announcement" className="announcement" style={style}>{announcement.text}</div>;
}

function ProductCard({ product, addToCart }) {
    return (
        <article className="card">
            <img src={`/img/${product.image}`} alt={product.name} />
            <h3>{product.name}</h3>
            {product.memberPrice === null ? (
                <p>${product.price} USD</p>
            ) : (
                <p><s>${product.price}</s> ${product.memberPrice} USD <span className="badge">Member price</span></p>
            )}
            <button type="button" onClick={() => addToCart(product)}>Add to cart</button>
        </article>
    );
}

// --- "What LaunchDarkly sees" panel -----------------------------------------

function FlagTable() {
    // useBoolVariation() gives only the value. useBoolVariationDetail() also
    // gives the reason for the value, such as which rule matched.
    const rows = [
        ['announcementOffer', useStringVariationDetail('announcementOffer', 'free-shipping')],
        ['earlyAccessDrop', useBoolVariationDetail('earlyAccessDrop', false)],
        ['memberPricing', useBoolVariationDetail('memberPricing', false)],
    ];
    return (
        <table>
            <thead>
                <tr>
                    <th>Flag key</th>
                    <th>Value</th>
                    <th>Evaluated in</th>
                    <th>Reason</th>
                </tr>
            </thead>
            <tbody id="flag-view">
                {rows.map(([key, detail]) => (
                    <tr key={key}>
                        <td>{key}</td>
                        <td>{String(detail.value)}</td>
                        <td>Browser (React)</td>
                        <td>{describeReason(detail.reason)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

// A reason looks like { kind: 'RULE_MATCH', ruleIndex: 0, ruleId: '...' }.
// The kinds you will see most are:
//   OFF          the flag is off
//   FALLTHROUGH  the flag is on, and no rule matched: the default rule
//   RULE_MATCH   a targeting rule matched
//   ERROR        the flag could not be evaluated, so you got the fallback
function describeReason(reason) {
    if (!reason) {
        return '';
    }
    if (reason.kind === 'RULE_MATCH') {
        return `RULE_MATCH (rule ${reason.ruleIndex + 1})`;
    }
    if (reason.kind === 'ERROR') {
        return `ERROR (${reason.errorKind})`;
    }
    return reason.kind;
}
