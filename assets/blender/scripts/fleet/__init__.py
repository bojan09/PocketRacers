"""Vehicle scripts, one module per class."""


def registry():
    vehicles = {}

    def car(vid):
        def deco(fn):
            vehicles[vid] = fn
            return fn
        return deco

    return vehicles, car
