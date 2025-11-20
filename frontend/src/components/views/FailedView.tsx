// src/components/views/FailedView.tsx
interface FailedViewProps {
  onRetry: () => void;
}

const FailedView = ({ onRetry }: FailedViewProps) => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-red-50 text-center ">
    <h2 className="text-3xl font-bold text-red-700 mb-4">Payment Failed</h2>
    <p className="text-lg mb-8">
      Unfortunately, the transaction could not be completed.
    </p>
    <button
      onClick={onRetry}
      className="bg-red-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-red-700 transition-transform active:scale-95"
    >
      Try Again
    </button>
  </div>
);
export default FailedView;
