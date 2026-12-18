import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// Never white-screen: any render crash shows a reload card instead.
class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return (
      <div style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"#0d0d0b",color:"#f3ead8",fontFamily:"sans-serif",textAlign:"center",padding:24}}>
        <div><h2>CR7 Intelligence</h2><p>Something hiccuped. Tap reload — your goals are safe.</p>
        <button onClick={() => window.location.reload()} style={{padding:"12px 22px",borderRadius:999,border:0,background:"#e6c47e",fontWeight:700}}>RELOAD</button></div>
      </div>);
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><ErrorBoundary><App /></ErrorBoundary></React.StrictMode>
);
