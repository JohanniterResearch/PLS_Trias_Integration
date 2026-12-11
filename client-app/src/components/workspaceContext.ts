import { createContext, useContext } from 'react';

export const WorkspaceContext = createContext(false);
export const useWorkspaceLayout = () => useContext(WorkspaceContext);
