import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './app/router';
import { ErpProvider } from './context/ErpContext';

export default function App() {
  return (
    <ErpProvider>
      <RouterProvider router={router} />
    </ErpProvider>
  );
}
