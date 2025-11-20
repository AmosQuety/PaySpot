const WaitingView = () => (
  <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 text-center ">
    <h2 className="text-2xl font-bold mb-4">Payment Initiated</h2>
    <p className="text-lg mb-6">
      Please check your phone and enter your PIN to approve the transaction.
    </p>
    <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500"></div>
  </div>
);
export default WaitingView;
