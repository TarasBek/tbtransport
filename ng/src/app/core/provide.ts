/* 🧩 Everything core/ gives the app, in one place: real data, or the demo (environment.demo). */
import {
  ErrorHandler,
  inject,
  provideAppInitializer,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import { environment } from '../../environments/environment';
import { Auth, SupabaseAuth } from './auth';
import { DemoAuth, DemoDocs, DemoDrive, DemoStatusStore } from './demo';
import { StatusStore } from './status-store';
import { Account } from './account';
import { MeService } from './me';
import { PartsStore } from './parts-store';
import { DemoAccount, DemoFirm, DemoMe, DemoParts } from './demo-cabinet';
import { Firm } from './firm';
import { DemoGroups, DemoPlace } from './demo-groups';
import { DemoLive } from './demo-live';
import { Live } from './live';
import { DemoLoads } from './demo-loads';
import { DemoChat } from './demo-chat';
import { DemoLogist } from './demo-logist';
import { DemoPlaces } from './demo-places';
import { DemoMapyApi, DemoPlannerApi } from './demo-planner';
import { Backup } from './backup';
import { DemoBackup } from './demo-backup';
import { DemoPublicStatus } from './demo-public';
import { PublicStatus } from './public-status';
import { DemoFuel } from './demo-fuel';
import { FuelPrices } from './fuel-prices';
import { DemoErrors } from './demo-errors';
import { DemoOwner } from './demo-owner';
import { ErrorReports } from './error-reports';
import { Owner } from './owner';
import { MapyApi } from './mapy-api';
import { PlannerApi } from './planner-api';
import { LoadPlaces } from './load-places';
import { LogistStore } from './logist-store';
import { ChatStore } from './chat';
import { Blocks } from './blocks';
import { DemoBlocks } from './demo-blocks';
import { LoadsStore } from './loads-store';
import { Groups } from './groups';
import { MyPlace } from './my-place';
import { Drive } from './drive';
import { DocsStore } from './docs-store';
import { AppErrorHandler } from './errors';
import { I18n } from './i18n';
import { SupabaseDocs } from './supabase-docs';
import { Theme } from './theme';

export function provideCore(): (Provider | EnvironmentProviders)[] {
  return [
    { provide: ErrorHandler, useClass: AppErrorHandler },
    environment.demo
      ? { provide: Auth, useClass: DemoAuth }
      : { provide: Auth, useClass: SupabaseAuth },
    environment.demo
      ? { provide: DocsStore, useClass: DemoDocs }
      : { provide: DocsStore, useClass: SupabaseDocs },
    ...(environment.demo
      ? [
          { provide: Live, useClass: DemoLive },
          { provide: Drive, useClass: DemoDrive },
          { provide: StatusStore, useClass: DemoStatusStore },
          { provide: PublicStatus, useClass: DemoPublicStatus },
          { provide: Account, useClass: DemoAccount },
          { provide: MeService, useClass: DemoMe },
          { provide: PartsStore, useClass: DemoParts },
          { provide: Groups, useClass: DemoGroups },
          { provide: MyPlace, useClass: DemoPlace },
          { provide: LoadsStore, useClass: DemoLoads },
          { provide: Firm, useClass: DemoFirm },
          { provide: ChatStore, useClass: DemoChat },
          { provide: Blocks, useClass: DemoBlocks },
          { provide: LogistStore, useClass: DemoLogist },
          { provide: LoadPlaces, useClass: DemoPlaces },
          { provide: PlannerApi, useClass: DemoPlannerApi },
          { provide: MapyApi, useClass: DemoMapyApi },
          { provide: Backup, useClass: DemoBackup },
          { provide: Owner, useClass: DemoOwner },
          { provide: ErrorReports, useClass: DemoErrors },
          { provide: FuelPrices, useClass: DemoFuel },
        ]
      : []),
    provideAppInitializer(() => {
      inject(Theme);
      return inject(I18n).load();
    }),
  ];
}
