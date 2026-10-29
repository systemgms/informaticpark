'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import {
  Users,
  Building2,
  Package,
  MapPin,
  DollarSign,
  AlertTriangle,
  AlertCircle,
  Clock,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/lib/api';
import { AssetMovement } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import { EMPTY_FIELD } from '@/lib/display';

interface AdminStats {
  users: number;
  custodians: number;
  assets: number;
  locations: number;
  totalValue: number;
  withoutCustodian: number;
  withoutLocation: number;
}

interface CustodianStats {
  assets: number;
  totalValue: number;
}

interface StatCardProps {
  href?: string;
  icon: React.ElementType;
  color: string;
  label: string;
  value: string | number;
  sub?: string;
  isLoading: boolean;
}

function StatCard({ href, icon: Icon, color, label, value, sub, isLoading }: StatCardProps) {
  const content = (
    <Card
      className={href ? 'hover:border-primary/50 transition-colors cursor-pointer h-full' : 'h-full'}
    >
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            {isLoading ? (
              <Skeleton className="h-9 w-24 mt-1" />
            ) : (
              <p className="text-4xl font-semibold mt-1 tabular-nums">{value}</p>
            )}
            {sub && <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{sub}</p>}
          </div>
          <div className={`p-3 rounded-xl shrink-0 ${color}`}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return href ? (
    <Link href={href} className="group">
      {content}
    </Link>
  ) : (
    content
  );
}

interface AlertCardProps {
  label: string;
  value: number;
}

function AlertCard({ label, value }: AlertCardProps) {
  if (value === 0) return null;
  return (
    <div className="flex items-center gap-3 rounded-lg border border-warning-border bg-warning-subtle px-4 py-3 text-sm">
      <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
      <span className="text-warning-text">
        <span className="font-semibold">{value}</span> {label}
      </span>
    </div>
  );
}

interface StatsErrorProps {
  message: string;
  onRetry: () => void;
}

function StatsError({ message, onRetry }: StatsErrorProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
        <div>
          <p className="font-medium text-destructive">No se pudieron cargar las estadísticas.</p>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      <Button type="button" variant="outline" onClick={onRetry}>
        <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
        Reintentar
      </Button>
    </div>
  );
}

interface PendingTransfersProps {
  movements: AssetMovement[];
  suffix: string;
}

function PendingTransfers({ movements, suffix }: PendingTransfersProps) {
  if (movements.length === 0) return null;
  const plural = movements.length > 1 ? 's' : '';
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-warning-text">
        <Clock className="w-4 h-4" />
        <span className="font-semibold text-sm">
          {movements.length} traspaso{plural} pendiente{plural} {suffix}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {movements.map((m) => (
          <Link
            key={m.id}
            href={`/admin/assets/${m.assetId}/historial`}
            className="flex items-center justify-between gap-3 rounded-lg border border-warning-border bg-warning-subtle px-4 py-3 hover:bg-warning-border/40 transition-colors"
          >
            <div className="text-sm">
              <span className="font-medium text-warning-text">{m.asset?.assetName ?? `Activo #${m.assetId}`}</span>
              {m.asset?.code && <span className="text-warning-text ml-2 font-mono text-xs">{m.asset.code}</span>}
              <p className="text-warning-text text-xs mt-0.5">Enviado por: {m.registeredBy?.name ?? EMPTY_FIELD}</p>
            </div>
            <span className="text-xs text-warning-text shrink-0 inline-flex items-center gap-1">
              Ver traspaso <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [custodianStats, setCustodianStats] = useState<CustodianStats | null>(null);
  const [pendingMovements, setPendingMovements] = useState<AssetMovement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadStats() {
      setIsLoading(true);
      setError(null);
      try {
        if (isAdmin) {
          const [users, custodians, locations, stats, pending] = await Promise.all([
            api.users.getAll({ limit: 1 }),
            api.custodians.getAll({ limit: 1 }),
            api.locations.getAll({ limit: 1 }),
            api.assets.getStats(),
            api.movements.getPendingForMe(),
          ]);
          if (isCancelled) return;
          setAdminStats({
            users: users.meta.total,
            custodians: custodians.meta.total,
            assets: stats.total,
            locations: locations.meta.total,
            totalValue: stats.totalValue,
            withoutCustodian: stats.withoutCustodian,
            withoutLocation: stats.withoutLocation,
          });
          setPendingMovements(pending || []);
        } else {
          const [stats, pending] = await Promise.all([api.assets.getStats(), api.movements.getPendingForMe()]);
          if (isCancelled) return;
          setCustodianStats({
            assets: stats.total,
            totalValue: stats.totalValue,
          });
          setPendingMovements(pending || []);
        }
      } catch (err) {
        if (isCancelled) return;
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }
    if (user !== null) loadStats();

    return () => {
      isCancelled = true;
    };
  }, [user, isAdmin, reloadCount]);

  const fmt = (n: number) =>
    n.toLocaleString('es-EC', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{isAdmin ? 'Panel de administración' : 'Mis activos'}</h1>
        <p className="text-muted-foreground mt-1">Gobernación Provincial de Morona Santiago</p>
      </div>

      {error ? (
        <StatsError message={error} onRetry={() => setReloadCount((count) => count + 1)} />
      ) : isAdmin ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              href="/admin/assets"
              icon={Package}
              color="text-primary bg-accent"
              label="Activos"
              value={adminStats?.assets ?? 0}
              sub="Total de bienes registrados"
              isLoading={isLoading}
            />
            <StatCard
              icon={DollarSign}
              color="text-primary bg-accent"
              label="Valor total del parque"
              value={isLoading ? EMPTY_FIELD : fmt(adminStats?.totalValue ?? 0)}
              sub="Suma del valor actual de todos los activos"
              isLoading={isLoading}
            />
            <StatCard
              href="/admin/custodians"
              icon={Building2}
              color="text-primary bg-accent"
              label="Custodios"
              value={adminStats?.custodians ?? 0}
              sub="Responsables de activos registrados"
              isLoading={isLoading}
            />
            <StatCard
              href="/admin/users"
              icon={Users}
              color="text-primary bg-accent"
              label="Usuarios"
              value={adminStats?.users ?? 0}
              sub="Cuentas de acceso al sistema"
              isLoading={isLoading}
            />
            <StatCard
              href="/admin/locations"
              icon={MapPin}
              color="text-primary bg-accent"
              label="Ubicaciones"
              value={adminStats?.locations ?? 0}
              sub="Cantones y parroquias registradas"
              isLoading={isLoading}
            />
          </div>

          {!isLoading && adminStats && (
            <div className="flex flex-col gap-2">
              <AlertCard label="activos sin custodio asignado" value={adminStats.withoutCustodian} />
              <AlertCard label="activos sin ubicación asignada" value={adminStats.withoutLocation} />
            </div>
          )}

          {!isLoading && <PendingTransfers movements={pendingMovements} suffix="de aprobar" />}
        </>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 max-w-lg">
            <StatCard
              href="/admin/assets"
              icon={Package}
              color="text-primary bg-accent"
              label="Mis activos"
              value={custodianStats?.assets ?? 0}
              sub="Bienes bajo tu custodia"
              isLoading={isLoading}
            />
            <StatCard
              icon={DollarSign}
              color="text-primary bg-accent"
              label="Valor total"
              value={isLoading ? EMPTY_FIELD : fmt(custodianStats?.totalValue ?? 0)}
              sub="Valor actual de tus activos"
              isLoading={isLoading}
            />
          </div>

          {!isLoading && (
            <PendingTransfers movements={pendingMovements} suffix="de aprobación del administrador" />
          )}
        </div>
      )}
    </div>
  );
}
