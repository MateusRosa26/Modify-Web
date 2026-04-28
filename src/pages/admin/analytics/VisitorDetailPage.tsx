import React from 'react';
import { useParams } from 'react-router-dom';

export const VisitorDetailPage: React.FC = () => {
  const { visitorId } = useParams<{ visitorId: string }>();
  return <div>Visitor Detail (stub) — id: {visitorId}</div>;
};
