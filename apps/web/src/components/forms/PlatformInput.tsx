import type { ComponentProps, ReactNode } from 'react';

type PlatformInputProps = ComponentProps<'input'> & { endAction?: ReactNode };

export function PlatformInput({ endAction, ...inputProps }: PlatformInputProps) {
  return <div className="platform-input">
    <input {...inputProps} />
    {endAction}
  </div>;
}
