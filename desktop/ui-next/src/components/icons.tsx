/* Phosphor is the one icon set in the app. This module keeps the old import
   names so screens do not carry a second visual language, and maps every icon
   to one weight: regular. strokeWidth is accepted and ignored on purpose. */
import type { ComponentType } from "react"
import type { IconProps as PhosphorIconProps } from "@phosphor-icons/react"
import { ArrowDown as PhArrowDown } from "@phosphor-icons/react/dist/csr/ArrowDown"
import { ArrowLeft as PhArrowLeft } from "@phosphor-icons/react/dist/csr/ArrowLeft"
import { ArrowUp as PhArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp"
import { ArrowsClockwise as PhArrowsClockwise } from "@phosphor-icons/react/dist/csr/ArrowsClockwise"
import { ArrowsOutSimple as PhArrowsOutSimple } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple"
import { Broadcast as PhBroadcast } from "@phosphor-icons/react/dist/csr/Broadcast"
import { Buildings as PhBuildings } from "@phosphor-icons/react/dist/csr/Buildings"
import { CaretDown as PhCaretDown } from "@phosphor-icons/react/dist/csr/CaretDown"
import { CaretRight as PhCaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import { CaretUp as PhCaretUp } from "@phosphor-icons/react/dist/csr/CaretUp"
import { Check as PhCheck } from "@phosphor-icons/react/dist/csr/Check"
import { CircleNotch as PhCircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch"
import { ClockCounterClockwise as PhClockCounterClockwise } from "@phosphor-icons/react/dist/csr/ClockCounterClockwise"
import { Cloud as PhCloud } from "@phosphor-icons/react/dist/csr/Cloud"
import { Copy as PhCopy } from "@phosphor-icons/react/dist/csr/Copy"
import { CreditCard as PhCreditCard } from "@phosphor-icons/react/dist/csr/CreditCard"
import { Crown as PhCrown } from "@phosphor-icons/react/dist/csr/Crown"
import { Crosshair as PhCrosshair } from "@phosphor-icons/react/dist/csr/Crosshair"
import { Desktop as PhDesktop } from "@phosphor-icons/react/dist/csr/Desktop"
import { DeviceMobile as PhDeviceMobile } from "@phosphor-icons/react/dist/csr/DeviceMobile"
import { DeviceTablet as PhDeviceTablet } from "@phosphor-icons/react/dist/csr/DeviceTablet"
import { DownloadSimple as PhDownloadSimple } from "@phosphor-icons/react/dist/csr/DownloadSimple"
import { GameController as PhGameController } from "@phosphor-icons/react/dist/csr/GameController"
import { Gauge as PhGauge } from "@phosphor-icons/react/dist/csr/Gauge"
import { Gear as PhGear } from "@phosphor-icons/react/dist/csr/Gear"
import { Globe as PhGlobe } from "@phosphor-icons/react/dist/csr/Globe"
import { HardDrives as PhHardDrives } from "@phosphor-icons/react/dist/csr/HardDrives"
import { House as PhHouse } from "@phosphor-icons/react/dist/csr/House"
import { Info as PhInfo } from "@phosphor-icons/react/dist/csr/Info"
import { Laptop as PhLaptop } from "@phosphor-icons/react/dist/csr/Laptop"
import { Link as PhLink } from "@phosphor-icons/react/dist/csr/Link"
import { Lock as PhLock } from "@phosphor-icons/react/dist/csr/Lock"
import { LockOpen as PhLockOpen } from "@phosphor-icons/react/dist/csr/LockOpen"
import { MagnifyingGlass as PhMagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass"
import { MapPin as PhMapPin } from "@phosphor-icons/react/dist/csr/MapPin"
import { Microphone as PhMicrophone } from "@phosphor-icons/react/dist/csr/Microphone"
import { Minus as PhMinus } from "@phosphor-icons/react/dist/csr/Minus"
import { MonitorPlay as PhMonitorPlay } from "@phosphor-icons/react/dist/csr/MonitorPlay"
import { Palette as PhPalette } from "@phosphor-icons/react/dist/csr/Palette"
import { PaintBrush as PhPaintBrush } from "@phosphor-icons/react/dist/csr/PaintBrush"
import { Play as PhPlay } from "@phosphor-icons/react/dist/csr/Play"
import { Plus as PhPlus } from "@phosphor-icons/react/dist/csr/Plus"
import { Plugs as PhPlugs } from "@phosphor-icons/react/dist/csr/Plugs"
import { Power as PhPower } from "@phosphor-icons/react/dist/csr/Power"
import { Printer as PhPrinter } from "@phosphor-icons/react/dist/csr/Printer"
import { Prohibit as PhProhibit } from "@phosphor-icons/react/dist/csr/Prohibit"
import { Pulse as PhPulse } from "@phosphor-icons/react/dist/csr/Pulse"
import { ShieldCheck as PhShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck"
import { ShieldSlash as PhShieldSlash } from "@phosphor-icons/react/dist/csr/ShieldSlash"
import { SignIn as PhSignIn } from "@phosphor-icons/react/dist/csr/SignIn"
import { SlidersHorizontal as PhSlidersHorizontal } from "@phosphor-icons/react/dist/csr/SlidersHorizontal"
import { Square as PhSquare } from "@phosphor-icons/react/dist/csr/Square"
import { SquaresFour as PhSquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour"
import { Stack as PhStack } from "@phosphor-icons/react/dist/csr/Stack"
import { Television as PhTelevision } from "@phosphor-icons/react/dist/csr/Television"
import { TextAa as PhTextAa } from "@phosphor-icons/react/dist/csr/TextAa"
import { Trash as PhTrash } from "@phosphor-icons/react/dist/csr/Trash"
import { Translate as PhTranslate } from "@phosphor-icons/react/dist/csr/Translate"
import { UserMinus as PhUserMinus } from "@phosphor-icons/react/dist/csr/UserMinus"
import { UsersThree as PhUsersThree } from "@phosphor-icons/react/dist/csr/UsersThree"
import { VideoCamera as PhVideoCamera } from "@phosphor-icons/react/dist/csr/VideoCamera"
import { WifiHigh as PhWifiHigh } from "@phosphor-icons/react/dist/csr/WifiHigh"
import { WifiSlash as PhWifiSlash } from "@phosphor-icons/react/dist/csr/WifiSlash"
import { X as PhX } from "@phosphor-icons/react/dist/csr/X"

export type IconProps = Omit<PhosphorIconProps, "weight"> & {
  /** Kept for call-site compatibility. Phosphor uses one weight. */
  strokeWidth?: number
}

export type IconComponent = ComponentType<IconProps>

function icon(Component: ComponentType<PhosphorIconProps>) {
  return function Icon({ strokeWidth: _strokeWidth, ...props }: IconProps) {
    return <Component weight="regular" color="currentColor" {...props} />
  }
}

export const Activity = icon(PhPulse)
export const ArrowDown = icon(PhArrowDown)
export const ArrowsOutSimple = icon(PhArrowsOutSimple)
export const ArrowDownToLine = icon(PhDownloadSimple)
export const ArrowLeft = icon(PhArrowLeft)
export const ArrowUp = icon(PhArrowUp)
export const Ban = icon(PhProhibit)
export const Building2 = icon(PhBuildings)
export const Cable = icon(PhPlugs)
export const Check = icon(PhCheck)
export const CheckIcon = Check
export const ChevronDown = icon(PhCaretDown)
export const ChevronDownIcon = ChevronDown
export const ChevronRight = icon(PhCaretRight)
export const ChevronRightIcon = ChevronRight
export const ChevronUpIcon = icon(PhCaretUp)
export const Cloud = icon(PhCloud)
export const Copy = icon(PhCopy)
export const CreditCard = icon(PhCreditCard)
export const Crown = icon(PhCrown)
export const Download = icon(PhDownloadSimple)
export const Gamepad2 = icon(PhGameController)
export const Gauge = icon(PhGauge)
export const Globe = icon(PhGlobe)
export const History = icon(PhClockCounterClockwise)
export const Home = icon(PhHouse)
export const Info = icon(PhInfo)
export const Languages = icon(PhTranslate)
export const Laptop = icon(PhLaptop)
export const Layers = icon(PhStack)
export const LayoutGrid = icon(PhSquaresFour)
export const Link2 = icon(PhLink)
export const Loader2 = icon(PhCircleNotch)
export const LockKeyhole = icon(PhLock)
export const LogIn = icon(PhSignIn)
export const MapPin = icon(PhMapPin)
export const Mic = icon(PhMicrophone)
export const Minus = icon(PhMinus)
export const Monitor = icon(PhDesktop)
export const MonitorPlay = icon(PhMonitorPlay)
export const Palette = icon(PhPalette)
export const PaintBrush = icon(PhPaintBrush)
export const Phone = icon(PhDeviceMobile)
export const Play = icon(PhPlay)
export const Plus = icon(PhPlus)
export const Power = icon(PhPower)
export const Printer = icon(PhPrinter)
export const Radar = icon(PhCrosshair)
export const RefreshCw = icon(PhArrowsClockwise)
export const RotateCw = icon(PhArrowsClockwise)
export const Router = icon(PhBroadcast)
export const Search = icon(PhMagnifyingGlass)
export const Server = icon(PhHardDrives)
export const Settings = icon(PhGear)
export const Settings2 = icon(PhSlidersHorizontal)
export const ShieldCheck = icon(PhShieldCheck)
export const ShieldOff = icon(PhShieldSlash)
export const Square = icon(PhSquare)
export const Tablet = icon(PhDeviceTablet)
export const Trash2 = icon(PhTrash)
export const Tv = icon(PhTelevision)
export const TextAa = icon(PhTextAa)
export const Unlock = icon(PhLockOpen)
export const UserMinus = icon(PhUserMinus)
export const Users = icon(PhUsersThree)
export const Video = icon(PhVideoCamera)
export const Wifi = icon(PhWifiHigh)
export const WifiOff = icon(PhWifiSlash)
export const X = icon(PhX)
export const XIcon = X
