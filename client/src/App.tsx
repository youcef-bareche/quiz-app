import { BrowserRouter, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import QuizDetailsPage from "./pages/QuizDetailsPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/quizzes/:quizId" element={<QuizDetailsPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;