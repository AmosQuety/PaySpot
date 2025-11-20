import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import NotFound from "./components/NotFound";
import PortalPage from "./pages/PortalPage";
import StripeCancel from "./pages/StripeCancel";
import SuccessView from "./components/views/SuccessView";
import Welcome from "./pages/Welcome";
import PaymentSuccess from "./pages/PaymentSuccess";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<PortalPage />} />
        <Route path="/payment/success" element={<PaymentSuccess />} />
        <Route path="/payment-cancelled" element={<StripeCancel />} />
        <Route path="/sucess-view" element={<SuccessView />} />
        <Route path="/welcome" element={<Welcome />} />

        <Route path="*" element={<NotFound />} />
      </Routes>

      <ToastContainer position="top-right" autoClose={3000} />
    </Router>
  );
}

export default App;
