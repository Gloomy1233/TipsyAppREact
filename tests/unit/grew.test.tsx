/** Only what happens while somebody looks is celebrated. */
import { act, renderHook } from "@testing-library/react-native";
import { useGrew } from "@/hooks/useGrew";

test("counts what goes up while I look, not what was there, came from the server late, or went down", () => {
  const { result, rerender } = renderHook((n: number | undefined) => useGrew(n), { initialProps: undefined });
  const see = (n: number | undefined) => act(() => rerender(n));
  see(3);
  expect(result.current).toBe(0);
  see(3);
  see(2);
  expect(result.current).toBe(0);
  see(4);
  expect(result.current).toBe(1);
  see(undefined);
  see(5);
  expect(result.current).toBe(2);
});
