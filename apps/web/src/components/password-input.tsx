'use client';

import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Yozilgan parolni tekshirib olish uchun ko'z tugmasi bor. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, 'type'>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className={cn(className, 'pr-11')} />
      <button
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/60 absolute inset-y-1 right-1 grid w-9 place-items-center rounded-md outline-none focus-visible:ring-2"
        // Bosilganda fokus va kursor maydonda qoladi
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible(!visible)}
      >
        <Icon className="size-[18px]" />
      </button>
    </div>
  );
}
