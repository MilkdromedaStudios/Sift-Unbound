package com.milkdromedastudios.siftunbound.mixin.client;

import com.milkdromedastudios.siftunbound.registry.ModTags;
import net.minecraft.client.Camera;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.level.material.FogType;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * With the camera inside ichor, the view is treated as submerged, as it is in water: thick fog in the biome's water fog
 * colour, and shader packs (Iris's {@code isEyeInWater}) switch to their underwater look. Rendering only: the camera's
 * fluid has no effect on gameplay, and ichor is still not water to anything else.
 */
@Mixin(Camera.class)
public abstract class CameraMixin {
	@Shadow
	private boolean initialized;
	@Shadow
	private Level level;
	@Shadow
	private Vec3 position;
	@Shadow
	@Final
	private BlockPos.MutableBlockPos blockPosition;

	@Inject(method = "getFluidInCamera", at = @At("RETURN"), cancellable = true)
	private void siftUnbound$submergedInIchor(CallbackInfoReturnable<FogType> cir) {
		if (cir.getReturnValue() != FogType.NONE || !initialized || level == null) {
			return;
		}
		FluidState fluid = level.getFluidState(blockPosition);
		if (fluid.is(ModTags.SOUL_WATER) && position.y < blockPosition.getY() + fluid.getHeightForCamera(level, blockPosition)) {
			cir.setReturnValue(FogType.WATER);
		}
	}
}
