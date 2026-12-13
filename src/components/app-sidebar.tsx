"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Settings, Users2 } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { APP_NAME, PARTS, type PartMenuItem } from "@/lib/parts";

const isActivePath = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

function NavItem({ item, pathname, badge }: { item: PartMenuItem; pathname: string; badge?: string }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={isActivePath(pathname, item.href)} tooltip={item.title} render={<Link href={item.href} />}>
        <item.icon />
        <span>{item.title}</span>
      </SidebarMenuButton>
      {badge && <SidebarMenuBadge className="text-muted-foreground text-[10px] font-normal">{badge}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );
}

export function AppSidebar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const activeParts = PARTS.filter((p) => p.status === "active");
  const plannedParts = PARTS.filter((p) => p.status === "planned");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <Users2 className="size-5 shrink-0" />
          <span className="text-sm font-semibold group-data-[collapsible=icon]:hidden">{APP_NAME}</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {/* 팀 공통 */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <NavItem item={{ title: "홈", href: "/", icon: Home }} pathname={pathname} />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* 사용 중인 파트: 파트별 메뉴 */}
        {activeParts.map((part) => (
          <SidebarGroup key={part.id}>
            <SidebarGroupLabel>{part.name}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {part.menu.map((item) => (
                  <NavItem key={item.href} item={item} pathname={pathname} />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        {/* 준비 중인 파트 */}
        {plannedParts.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>다른 파트</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {plannedParts.map((part) => (
                  <NavItem
                    key={part.id}
                    item={{ title: part.name, href: part.basePath, icon: part.icon }}
                    pathname={pathname}
                    badge="준비 중"
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {isAdmin && (
          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu>
                <NavItem item={{ title: "설정", href: "/settings", icon: Settings }} pathname={pathname} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
