import { useQuery } from '@tanstack/react-query';
import * as dashboardService from '../../services/dashboardService';

export const dashboardKeys = {
  all: ['dashboard'] as const,
};

export function useDashboardStats() {
  return useQuery({ queryKey: dashboardKeys.all, queryFn: dashboardService.getStats });
}
