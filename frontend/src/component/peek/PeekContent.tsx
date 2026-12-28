import type { ComponentChildren } from 'preact';
import type { Peek, PeekKind } from '../../model/route.ts';
import { AssetPeek } from './AssetPeek.tsx';
import { ControlPeek } from './ControlPeek.tsx';
import { DataPeek } from './DataPeek.tsx';
import { PersonPeek } from './PersonPeek.tsx';
import { PolicyPeek } from './PolicyPeek.tsx';
import { RiskPeek } from './RiskPeek.tsx';
import { SystemPeek } from './SystemPeek.tsx';
import { TaskPeek } from './TaskPeek.tsx';
import { VendorPeek } from './VendorPeek.tsx';

const CONTENTS: Readonly<Record<PeekKind, (props: { readonly id: string }) => ComponentChildren>> = {
  asset: AssetPeek,
  system: SystemPeek,
  control: ControlPeek,
  risk: RiskPeek,
  vendor: VendorPeek,
  task: TaskPeek,
  policy: PolicyPeek,
  person: PersonPeek,
  data: DataPeek
};

export function PeekContent({ peek: { kind, id } }: { readonly peek: Peek }) {
  const Content = CONTENTS[kind];

  return <Content id={id} />;
}
