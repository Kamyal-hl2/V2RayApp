#!/bin/sh
# scripts/router-tproxy-example.sh
#
# ПРИМЕР для OpenWrt-роутера, если хотите завернуть ВЕСЬ трафик TV (и других
# устройств LAN) через xray-core прозрачно, без ручной настройки HTTP-прокси
# на каждом устройстве. Это стандартная техника (TPROXY + iptables),
# задокументированная в проектах v2ray/xray под "transparent proxy".
#
# Адаптируйте под свою сеть: интерфейс, диапазон адресов, порт TPROXY-inbound
# в xray-конфиге (добавьте отдельный inbound с protocol=dokodemo-door или
# tproxy на стороне xray-core — см. официальные примеры xray-core/examples).
#
# ЭТО НЕ АВТОМАТИЧЕСКИЙ СКРИПТ "ПОДКЛЮЧИ И РАБОТАЕТ" — прежде чем применять,
# разберитесь, что делает каждая строчка, на тестовом роутере/VLAN.

LAN_IF="br-lan"
TPROXY_PORT="12345"   # должен совпадать с портом tproxy-inbound в xray config
ROUTE_TABLE="100"

# Маркировка трафика с LAN для перенаправления в tproxy
iptables -t mangle -N XRAY_TPROXY
iptables -t mangle -A XRAY_TPROXY -d 127.0.0.0/8 -j RETURN
iptables -t mangle -A XRAY_TPROXY -d 192.168.0.0/16 -j RETURN
iptables -t mangle -A XRAY_TPROXY -d 10.0.0.0/8 -j RETURN
iptables -t mangle -A XRAY_TPROXY -p tcp -j TPROXY --on-port "$TPROXY_PORT" --tproxy-mark 1
iptables -t mangle -A XRAY_TPROXY -p udp -j TPROXY --on-port "$TPROXY_PORT" --tproxy-mark 1

iptables -t mangle -A PREROUTING -i "$LAN_IF" -j XRAY_TPROXY

# Policy routing, чтобы промаркированные пакеты уходили через локальный стек
ip rule add fwmark 1 table "$ROUTE_TABLE"
ip route add local 0.0.0.0/0 dev lo table "$ROUTE_TABLE"

echo "Правила применены. Откатить: iptables -t mangle -F XRAY_TPROXY; ip rule del fwmark 1 table $ROUTE_TABLE"
