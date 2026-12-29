import { useTheme } from 'next-themes';

export const useEditorTheme = () => (useTheme().resolvedTheme === 'dark' ? 'dark' : 'light');
