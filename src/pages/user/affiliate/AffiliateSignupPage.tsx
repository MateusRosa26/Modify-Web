import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export const AffiliateSignupPage: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    navigate('/user/affiliate', { replace: true });
  }, [navigate]);

  return null;
};
