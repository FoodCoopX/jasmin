import type { ReactNode } from "react";
import { Text, View } from "@react-pdf/renderer";
import { marketListStyles, type MarketListGroup } from "./marketListStyles";
import { sheetStyles } from "./sheetBase";

/** A product group's heading in the market lists, repeated on every page the
 *  group runs over, so it heads a ``HeadedSection``; ``children`` follow the
 *  name, as the order list's columns to write in do. */
export function GroupHeading({
  group,
  children,
}: {
  group: MarketListGroup;
  children?: ReactNode;
}) {
  return (
    <View style={marketListStyles.groupHeading} fixed>
      <View style={marketListStyles.groupTitle}>
        <Text style={[marketListStyles.plu, marketListStyles.groupNumber]}>
          {group.number ?? ""}
        </Text>
        <Text style={sheetStyles.groupLabel}>{group.name}</Text>
      </View>
      {children}
    </View>
  );
}
