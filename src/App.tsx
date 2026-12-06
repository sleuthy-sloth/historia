import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import CivilizationIntro from './pages/CivilizationIntro'
import CivilizationPath from './pages/CivilizationPath'
import LessonPlayer from './pages/LessonPlayer'
import Review from './pages/Review'
import Timeline from './pages/Timeline'
import KeyIdeas from './pages/KeyIdeas'
import Settings from './pages/Settings'
import About from './pages/About'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/civ/:civId" element={<CivilizationIntro />} />
        <Route path="/civ/:civId/path" element={<CivilizationPath />} />
        <Route path="/civ/:civId/timeline" element={<Timeline />} />
        <Route path="/ideas" element={<KeyIdeas />} />
        <Route path="/lesson/:civId/:lessonId" element={<LessonPlayer />} />
        <Route path="/review" element={<Review />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}
