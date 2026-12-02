import { BrowserRouter, Route, Routes } from "react-router-dom";

import { ActivityPage } from "../features/activity/ActivityPage";
import { DestinationsPage } from "../features/destinations/DestinationsPage";
import { LimitsPage } from "../features/limits/LimitsPage";
import { SendPage } from "../features/send/SendPage";
import { VaultPage } from "../features/vault/VaultPage";
import { Layout } from "./Layout";
import { NotFound } from "./NotFound";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<VaultPage />} />
          <Route path="destinations" element={<DestinationsPage />} />
          <Route path="send" element={<SendPage />} />
          <Route path="limits" element={<LimitsPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="destinations/new" element={<DestinationsPage adding />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
