import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import Layout from "./components/Layout"
import { ReportProvider } from "./context/ReportProvider"
import DashboardPage from "./pages/DashboardPage"
import LandingHomePage from "./pages/LandingHomePage"
import PatientPage from "./pages/PatientPage"
import ResultPage from "./pages/ResultPage"
import ReviewPage from "./pages/ReviewPage"
import UploadPage from "./pages/UploadPage"

export default function App() {
  return (
    <BrowserRouter>
      <ReportProvider>
        <Routes>
          <Route path="/" element={<LandingHomePage />} />
          <Route
            path="/app"
            element={
              <Layout>
                <UploadPage />
              </Layout>
            }
          />
          <Route
            path="/review"
            element={
              <Layout>
                <ReviewPage />
              </Layout>
            }
          />
          <Route
            path="/patient"
            element={
              <Layout>
                <PatientPage />
              </Layout>
            }
          />
          <Route
            path="/result"
            element={
              <Layout>
                <ResultPage />
              </Layout>
            }
          />
          <Route
            path="/dashboard"
            element={
              <Layout>
                <DashboardPage />
              </Layout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ReportProvider>
    </BrowserRouter>
  )
}
