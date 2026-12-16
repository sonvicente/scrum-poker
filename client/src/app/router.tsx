import { Route, Routes } from 'react-router-dom';
import { LandingRoute } from './routes/landing';
import { RoomRoute } from './routes/room';

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<LandingRoute />} />
      <Route path="/sala/:code" element={<RoomRoute />} />
    </Routes>
  );
}
